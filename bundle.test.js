// Smoke-tests the committed client.js the way DSH loads it, with a tiny hook runner instead of React.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const FIXED_NOW = Date.parse('2026-12-24T12:31:00Z')
const source = readFileSync(new URL('./client.js', import.meta.url), 'utf8')

/** A hook runner that understands only the hooks this widget uses. */
function createRenderer() {
  const instances = new Map()
  let current = null
  let cursor = 0
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

  const React = {
    createElement(type, props, ...children) {
      const next = { ...(props || {}) }
      if (children.length === 1) next.children = children[0]
      else if (children.length > 1) next.children = children
      return { type, props: next }
    },
    useState(initial) {
      const inst = current
      const index = cursor++
      if (!Object.hasOwn(inst.hooks, index)) inst.hooks[index] = typeof initial === 'function' ? initial() : initial
      return [inst.hooks[index], value => { inst.hooks[index] = typeof value === 'function' ? value(inst.hooks[index]) : value }]
    },
    useRef(initial) {
      const inst = current
      const index = cursor++
      if (!Object.hasOwn(inst.hooks, index)) inst.hooks[index] = { current: initial }
      return inst.hooks[index]
    },
    useEffect(fn, deps) { current.pending.push({ index: cursor++, fn, deps }) },
    useLayoutEffect(fn, deps) { current.pending.push({ index: cursor++, fn, deps }) },
  }

  function renderComponent(node, path) {
    let inst = instances.get(path)
    if (!inst) { inst = { hooks: [], effects: new Map(), pending: [] }; instances.set(path, inst) }
    const previous = current
    const previousCursor = cursor
    current = inst
    cursor = 0
    inst.pending = []
    const output = node.type(node.props || {})
    current = previous
    cursor = previousCursor

    const nextEffects = new Map()
    const run = []
    for (const pending of inst.pending) {
      const previousEffect = inst.effects.get(pending.index)
      if (previousEffect && same(previousEffect.deps, pending.deps)) nextEffects.set(pending.index, previousEffect)
      else { nextEffects.set(pending.index, pending); run.push(pending) }
    }
    for (const [index, previousEffect] of inst.effects) {
      if (nextEffects.get(index) !== previousEffect && typeof previousEffect.cleanup === 'function') previousEffect.cleanup()
    }
    inst.effects = nextEffects
    for (const effect of run) {
      const cleanup = effect.fn()
      effect.cleanup = typeof cleanup === 'function' ? cleanup : undefined
    }
    return renderNode(output, path)
  }

  function renderNode(node, path) {
    if (node == null || node === false || node === true) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map((child, i) => renderNode(child, `${path}.${i}`)).join('')
    if (typeof node.type === 'function') return renderComponent(node, path)
    const { children, ...props } = node.props || {}
    let attrs = ''
    for (const [key, value] of Object.entries(props)) {
      if (key === 'key' || key === 'ref' || value == null || value === false) continue
      attrs += ` ${key}="${String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`
    }
    const list = children === undefined ? [] : Array.isArray(children) ? children : [children]
    return `<${node.type}${attrs}>${list.map((child, i) => renderNode(child, `${path}.${i}`)).join('')}</${node.type}>`
  }

  /** Render a component function from its current hook state. */
  function render(component, props) {
    return renderNode(React.createElement(component, props), 'root')
  }

  /** Run every effect cleanup, as React does on unmount. */
  function unmount() {
    for (const inst of instances.values()) {
      for (const effect of inst.effects.values()) {
        if (typeof effect.cleanup === 'function') effect.cleanup()
        effect.cleanup = undefined
      }
      inst.effects.clear()
    }
  }

  return { React, render, unmount }
}

function createRef(initial) {
  let value = initial
  const listeners = new Set()
  return {
    ref: {
      get: () => value,
      subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    },
    set(next) { value = next; for (const listener of [...listeners]) listener() },
    get listenerCount() { return listeners.size },
  }
}

/** Load client.js in a sandbox that mimics the page module loader and a minimal host. */
function loadClient() {
  let registration
  let timers = new Map()
  let nextTimer = 1
  let documentListeners = 0
  let windowListeners = 0
  const sandbox = {
    window: { __ModuleLoader__: { load(entry) { registration = entry } } },
    document: {
      hidden: false,
      addEventListener() { documentListeners++ },
      removeEventListener() { documentListeners-- },
    },
    addEventListener() { windowListeners++ },
    removeEventListener() { windowListeners-- },
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id },
    clearTimeout(id) { timers.delete(id) },
    // The widget reads the time through Date.now(); give it a fixed instant.
    Date: class extends Date { static now() { return FIXED_NOW } },
    Intl,
  }
  vm.runInNewContext(source, sandbox)
  return {
    registration,
    get documentListeners() { return documentListeners },
    get windowListeners() { return windowListeners },
    get pendingTimers() { return timers.size },
    get timerDelay() { return [...timers.values()][0]?.ms },
  }
}

function mount(config) {
  const client = loadClient()
  const renderer = createRenderer()
  let layer
  const ctx = {
    effect(fn) { fn() },
    locale: {
      register() {},
      bind: () => key => ({ prior: 'yesterday', next: 'tomorrow' })[key] || key,
    },
    slots: { inject(name, fn) { fn() }, register(options, component) { layer = component; return () => {} } },
    get() { return undefined },
  }
  const plugin = client.registration.factory(name => {
    if (name === 'react') return renderer.React
    throw new Error(`unexpected require: ${name}`)
  })
  plugin.apply(ctx, config)
  return { client, renderer, layer }
}

const hour = html => [...html.matchAll(/<time dateTime="([^"]+)">([^<]+)<\/time>/g)].map(m => m[2])

test('the built bundle registers under the public package name', () => {
  const { registration } = loadClient()
  assert.equal(registration.id, 'dsh-astra-clock')
  assert.equal(typeof registration.factory, 'function')
})

test('renders default clocks and accepts synced config updates without remounting', () => {
  const field = createRef(['Europe/London', 'Asia/Tokyo'])
  const { layer, renderer, client } = mount({ timeZones: field.ref })
  try {
    let html = renderer.render(layer, { wide: true, children: 'New Session' })
    assert.match(html, /title="London \(Europe\/London\) · 2026-12-24 12:31"/)
    assert.match(html, /title="Tokyo \(Asia\/Tokyo\) · 2026-12-24 21:31"/)
    assert.deepEqual(hour(html), ['12:31', '21:31'])
    assert.match(html, /<div className="astra-new-session">New Session<\/div>/)
    assert.equal(client.documentListeners, 1)
    assert.equal(client.windowListeners, 1)
    assert.ok(client.pendingTimers >= 1)
    assert.equal(field.listenerCount, 1)

    // DSH pushes a new volatile value; the same component instance must redraw.
    field.set(['America/New_York', 'Australia/Sydney'])
    html = renderer.render(layer, { wide: true, children: 'New Session' })
    assert.match(html, /New York \(America\/New_York\) · 2026-12-24 07:31/)
    assert.match(html, /Sydney \(Australia\/Sydney\) · 2026-12-24 23:31/)
    assert.deepEqual(hour(html), ['07:31', '23:31'])

    // A day-offset badge is computed relative to the first clock (Kiritimati is already on the 25th).
    field.set(['Pacific/Pago_Pago', 'Pacific/Kiritimati'])
    html = renderer.render(layer, { wide: true, children: 'New Session' })
    assert.deepEqual(hour(html), ['01:31', '02:31'])
    assert.match(html, /<small>tomorrow<\/small>/)
  } finally {
    renderer.unmount()
  }
  assert.equal(client.documentListeners, 0)
  assert.equal(client.windowListeners, 0)
  assert.equal(client.pendingTimers, 0)
  assert.equal(field.listenerCount, 0)
})

test('invalid and missing zone config gracefully falls back in the rendered widget', () => {
  const broken = createRef(['Not/AZone', 42])
  const { layer, renderer } = mount({ timeZones: broken.ref })
  try {
    let html = renderer.render(layer, { wide: true, children: null })
    assert.match(html, /title="Shanghai \(Asia\/Shanghai\) · 2026-12-24 20:31"/)
    assert.deepEqual(hour(html), ['20:31', '04:31'])
  } finally {
    renderer.unmount()
  }

  const missing = mount({ timeZones: createRef(undefined).ref })
  try {
    const html = missing.renderer.render(missing.layer, { wide: true, children: null })
    assert.match(html, /Shanghai \(Asia\/Shanghai\)/)
    assert.equal(hour(html).length, 2)
  } finally {
    missing.renderer.unmount()
  }
})

test('a collapsed or narrow sidebar keeps the host content', () => {
  const { layer, renderer } = mount({})
  try {
    assert.equal(renderer.render(layer, { wide: false, children: 'New Session' }), 'New Session')
    const html = renderer.render(layer, { wide: true, children: 'New Session' })
    assert.match(html, /@container\(max-width:180px\)\{\.astra-pair\{display:none\}\}/)
    assert.match(html, /min-width:0;container-type:inline-size/)
  } finally {
    renderer.unmount()
  }
})
