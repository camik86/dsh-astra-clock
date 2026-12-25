// Generated from time.js and ui.js by build.js — edit those files, then run "npm run build".
window.__ModuleLoader__.load({id:"dsh-astra-clock",factory(require){
// Pure time-zone helpers shared by the browser widget and its tests.

/** Zones shown before anything is configured: the original Beijing / San José pair. */
const DEFAULT_TIME_ZONES = Object.freeze(['Asia/Shanghai', 'America/Los_Angeles'])

/** Friendly names for the two original clocks, keyed by canonical IANA identifier. */
const CUSTOM_ZONE_LABELS = Object.freeze({
  'asia/shanghai': '北京',
  'america/los_angeles': 'San José',
})

/** Upper bound that keeps the compact sidebar row readable. */
const MAX_TIME_ZONES = 4

// IANA identifiers only: one or more slash-separated names (UTC is the one-part case).
// Newer Intl implementations also accept offset strings such as "+08:00"; those are not documented zones.
const IANA_NAME = /^[A-Za-z][A-Za-z0-9_+\-]*(?:\/[A-Za-z0-9_+\-]+)*$/
const DAY_MS = 86400000
const formatters = new Map()

function formatter(timeZone) {
  let format = formatters.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    formatters.set(timeZone, format)
  }
  return format
}

/** Validate one IANA name with the runtime's own Intl data; returns the trimmed name or null. */
function normalizeTimeZone(value) {
  if (typeof value !== 'string') return null
  const zone = value.trim()
  if (!IANA_NAME.test(zone)) return null
  try {
    formatter(zone)
    return zone
  } catch {
    return null
  }
}

/** Visible city label: a friendly name where one exists, otherwise the last path segment with underscores as spaces. */
function zoneLabel(timeZone) {
  const name = typeof timeZone === 'string' ? timeZone.trim() : ''
  if (!name) return 'UTC'
  let canonical = name
  try { canonical = formatter(name).resolvedOptions().timeZone || name } catch {}
  const friendly = CUSTOM_ZONE_LABELS[canonical.toLowerCase()] || CUSTOM_ZONE_LABELS[name.toLowerCase()]
  if (friendly) return friendly
  const city = (name.split('/').pop() || name).replaceAll('_', ' ')
  return city || 'UTC'
}

/**
 * Turn a configured value into the zones the widget draws.
 * Invalid, duplicate and surplus entries are ignored; an empty result falls back to the defaults.
 */
function normalizeTimeZones(value) {
  const zones = []
  const seen = new Set()
  for (const item of Array.isArray(value) ? value : []) {
    const zone = normalizeTimeZone(item)
    if (!zone) continue
    let key = zone
    try { key = formatter(zone).resolvedOptions().timeZone || zone } catch {}
    if (seen.has(key)) continue
    seen.add(key)
    zones.push(zone)
    if (zones.length >= MAX_TIME_ZONES) break
  }
  return zones.length ? zones : [...DEFAULT_TIME_ZONES]
}

/** Local wall-clock reading for each requested zone, with a sun/moon hint by local hour. */
function clocks(now = Date.now(), timeZones = DEFAULT_TIME_ZONES) {
  return normalizeTimeZones(timeZones).map(timeZone => {
    const format = formatter(timeZone)
    const { year, month, day, hour, minute } = Object.fromEntries(format.formatToParts(now).map(p => [p.type, p.value]))
    return {
      timeZone,
      label: zoneLabel(timeZone),
      date: `${year}-${month}-${day}`,
      time: `${hour}:${minute}`,
      icon: +hour >= 6 && +hour < 18 ? '☀️' : '🌙',
    }
  })
}

/** Whole calendar days from `fromDate` to `toDate` (both YYYY-MM-DD); used for the day-offset badge. */
function dayOffset(fromDate, toDate) {
  const day = date => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY_MS }
  return Math.round(day(toDate) - day(fromDate))
}

function watchMinute(refresh, env=globalThis) {
  let timer
  function sync() {
    env.clearTimeout(timer)
    if (env.document.hidden) return
    const now = env.Date.now()
    refresh(now)
    timer = env.setTimeout(sync,60000-now%60000+20)
  }
  env.document.addEventListener('visibilitychange',sync)
  env.addEventListener('focus',sync)
  sync()
  return () => {
    env.clearTimeout(timer)
    env.document.removeEventListener('visibilitychange',sync)
    env.removeEventListener('focus',sync)
  }
}


/** The Host schema is the only place Config is declared; the browser face receives SyncedConfig refs. */
function syncedField(config, key) {
  const field = config && config[key]
  return field && typeof field.get === 'function' ? field : null
}

function plugin(React) {
  const h=React.createElement
  return { inject:['slots','locale'], apply(ctx, config) {
    ctx.effect(()=>ctx.locale.register('astraClock',{
      zh:{prior:'昨日',next:'明日'},en:{prior:'−1d',next:'+1d'}
    }))
    const t=ctx.locale.bind('astraClock'), nodes=new Set()
    const field=syncedField(config,'timeZones')
    const readZones=()=>{
      if(field)return field.get()
      const plain=config&&config.timeZones
      return Array.isArray(plain)?plain:undefined
    }
    function Clock() {
      const [now,setNow]=React.useState(Date.now)
      const [zones,setZones]=React.useState(readZones)
      React.useEffect(()=>watchMinute(setNow),[])
      React.useEffect(()=>{
        if(!field||typeof field.subscribe!=='function')return
        const sync=()=>setZones(readZones())
        sync()
        return field.subscribe(sync)
      },[])
      const pair=clocks(now,zones)
      return h('div',{className:'astra-pair'},pair.map(clock=>{
        const offset=dayOffset(pair[0].date,clock.date)
        const badge=offset===-1?t('prior'):offset===1?t('next'):offset!==0?(offset>0?'+':'−')+Math.abs(offset)+'d':null
        return h('div',{key:clock.timeZone,title:`${clock.label} (${clock.timeZone}) · ${clock.date} ${clock.time}`},
          h('div',{className:'astra-city'},h('span',{'aria-hidden':true},clock.icon),
            h('span',{className:'astra-name'},clock.label),
            badge&&h('small',null,badge)),
          h('time',{dateTime:`${clock.date}T${clock.time}`},clock.time))
      }))
    }
    function Layer({wide,children}) {
      const ref=React.useRef(null)
      React.useLayoutEffect(()=>{const el=ref.current;if(el){nodes.add(el);return ()=>nodes.delete(el)}},[wide])
      if(!wide)return children
      return h('div',{className:'astra-clocks',ref},h('style',null,`
        .astra-clocks{width:100%;min-width:0;container-type:inline-size}
        .astra-new-session{display:flex;width:100%;min-width:0}
        .astra-pair,.astra-pair>div,.astra-city{display:flex;align-items:center;white-space:nowrap}
        .astra-pair{justify-content:space-evenly;flex-wrap:wrap;gap:2px 6px;line-height:19px;padding-bottom:7px;color:var(--dsw-alias-label-primary)}
        .astra-pair>div{flex:0 0 auto;max-width:100%;min-width:0;gap:5px}
        .astra-city{gap:3px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
        .astra-name{overflow:hidden;text-overflow:ellipsis;max-width:9em}
        .astra-city small{flex:none;font-size:10px}
        .astra-pair time{flex:none;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
        @container(max-width:240px){.astra-city{font-size:11px;gap:2px}.astra-pair>div{gap:3px}.astra-pair time{font-size:13px}}
        @container(max-width:215px){.astra-city>span[aria-hidden="true"]{display:none}}
        @container(max-width:180px){.astra-pair{display:none}}
      `),h(Clock),h('div',{className:'astra-new-session'},children))
    }
    const name='sidebar.session.action'
    ctx.slots.inject(name,()=>ctx.slots.register({name,id:'astra-clock',order:0,locale:'astraClock'},Layer))
    const inspect=ctx.get('cordisInspect')
    if(inspect)ctx.effect(()=>inspect.register({manifest:{id:'AstraClock',description:'Sidebar clock checks',methods:[{name:'snapshot',description:'Clock labels and own layout only',inputSchema:{type:'object',properties:{},additionalProperties:false},outputSchema:{description:'Clock and wrapper metrics'}}]},query(method){
      if(method!=='snapshot')throw Error('Unknown method')
      return {build:3,items:[...nodes].map(el=>{
        const pair=el.querySelector('.astra-pair'),row=el.querySelector('.astra-new-session')
        const button=row.querySelector('button,[role="button"]')
        return {cities:[...pair.children].map(c=>c.title),width:el.offsetWidth,clockHeight:pair.offsetHeight,
          button:button && {width:button.offsetWidth,height:button.offsetHeight,hasLabel:!!button.innerText.trim(),clipped:button.scrollWidth>button.clientWidth},
          overflow:el.scrollWidth>el.clientWidth,stacked:pair.getBoundingClientRect().bottom<=row.getBoundingClientRect().top}
      })}
    }}))
  }}
}

return plugin(require('react'))
}})
