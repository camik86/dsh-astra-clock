import test from 'node:test'
import assert from 'node:assert/strict'
import { Config } from './index.js'
import { DEFAULT_TIME_ZONES } from './time.js'

// A direct Config(raw) call wraps volatile fields in `.get()` references, as the Host does.
const value = config => {
  const resolved = Config(config)
  return resolved.timeZones && typeof resolved.timeZones.get === 'function' ? resolved.timeZones.get() : resolved.timeZones
}

test('host config exposes the default zones to the client', () => {
  assert.deepEqual(value({}), [...DEFAULT_TIME_ZONES])
  assert.deepEqual(value({ timeZones: ['Europe/London', 'Asia/Tokyo'] }), ['Europe/London', 'Asia/Tokyo'])
})

test('host config rejects wrong types and keeps timeZones volatile', () => {
  assert.throws(() => Config({ timeZones: 'Asia/Tokyo' }), /array/i)
  assert.throws(() => Config({ timeZones: ['Asia/Tokyo', 42] }), /string/i)
  assert.equal(Config.dict.timeZones.meta.volatile, true)
})
