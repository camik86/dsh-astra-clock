import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_TIME_ZONES, MAX_TIME_ZONES, clocks, dayOffset, normalizeTimeZone,
  normalizeTimeZones, watchMinute, zoneLabel,
} from './time.js'

const at = (iso, zones) => zones === undefined ? clocks(Date.parse(iso + 'Z')) : clocks(Date.parse(iso + 'Z'), zones)

test('winter and summer offsets',()=>{
  assert.deepEqual(at('2026-12-24T12:31').map(c=>c.time),['20:31','04:31'])
  assert.deepEqual(at('2026-07-24T12:31').map(c=>c.time),['20:31','05:31'])
})

test('previous year and midnight',()=>{
  assert.deepEqual(at('2026-12-31T16:00').map(c=>[c.date,c.time]),[['2027-01-01','00:00'],['2026-12-31','08:00']])
})

test('California DST boundaries',()=>{
  assert.deepEqual(['03-08T09:59','03-08T10:00','11-01T08:59','11-01T09:00'].map(s=>at('2026-'+s)[1].time),['01:59','03:00','01:59','01:00'])
})

test('day and night use local hours',()=>{
  assert.deepEqual(at('2026-12-24T10:00').map(c=>c.icon),['🌙','🌙'])
  assert.deepEqual(at('2026-12-24T14:00').map(c=>c.icon),['🌙','☀️'])
})

test('align to minute, resume and clean up',()=>{
  const env=new EventTarget(), ticks=[]
  let now=59900,delay
  Object.assign(env,{document:new EventTarget(),Date:{now:()=>now},setTimeout(fn,ms){delay=ms},clearTimeout(){delay=null}})
  const off=watchMinute(t=>ticks.push(t),env)
  assert.equal(delay,120)
  env.document.hidden=true;env.document.dispatchEvent(new Event('visibilitychange'));assert.equal(delay,null)
  now=720001;env.document.hidden=false;env.document.dispatchEvent(new Event('visibilitychange'))
  off();env.dispatchEvent(new Event('focus'));assert.equal(delay,null);assert.deepEqual(ticks,[59900,720001])
})

test('defaults keep the original pair and read as city names',()=>{
  const pair=at('2026-12-24T12:31')
  assert.deepEqual(pair.map(c=>c.timeZone),['Asia/Shanghai','America/Los_Angeles'])
  assert.deepEqual(pair.map(c=>c.label),['北京','San José'])
  assert.ok(pair.every(c=>c.timeZone&&c.label&&c.date&&c.time&&c.icon))
  assert.deepEqual(DEFAULT_TIME_ZONES,['Asia/Shanghai','America/Los_Angeles'])
})

test('custom IANA zones are used in order and follow their own DST',()=>{
  const zones=['Europe/London','Asia/Tokyo']
  assert.deepEqual(at('2026-01-24T12:31',zones).map(c=>c.time),['12:31','21:31'])
  assert.deepEqual(at('2026-07-24T12:31',zones).map(c=>c.time),['13:31','21:31'])
  assert.deepEqual(at('2026-01-24T12:31',zones).map(c=>c.timeZone),zones)
  // Sydney and New York change clocks in opposite seasons.
  const southern=['Australia/Sydney','America/New_York']
  assert.deepEqual(at('2026-01-24T12:31',southern).map(c=>c.time),['23:31','07:31'])
  assert.deepEqual(at('2026-07-24T12:31',southern).map(c=>c.time),['22:31','08:31'])
  // Northern-Hemisphere DST boundary in a non-default zone.
  assert.deepEqual(['2026-03-08T06:59','2026-03-08T07:00'].map(s=>at(s,['America/New_York'])[0].time),['01:59','03:00'])
  // The sun/moon hint follows the configured zone's local hour.
  assert.deepEqual(at('2026-12-24T02:00',['Asia/Tokyo']).map(c=>c.icon),['☀️'])
  assert.deepEqual(at('2026-12-24T02:00',['America/Los_Angeles']).map(c=>c.icon),['🌙'])
})

test('labels stay readable for any IANA zone',()=>{
  assert.equal(zoneLabel('America/Los_Angeles'),'San José')
  assert.equal(zoneLabel('Asia/Shanghai'),'北京')
  assert.equal(zoneLabel('america/los_angeles'),'San José')
  assert.equal(zoneLabel('US/Pacific'),'San José')
  assert.equal(zoneLabel('America/Argentina/Buenos_Aires'),'Buenos Aires')
  assert.equal(zoneLabel('Asia/Kolkata'),'Kolkata')
  assert.equal(zoneLabel('Asia/Ho_Chi_Minh'),'Ho Chi Minh')
  assert.equal(zoneLabel('UTC'),'UTC')
  assert.equal(zoneLabel('Etc/GMT+8'),'GMT+8')
  const custom=at('2026-12-24T12:31',['America/New_York','America/Argentina/Buenos_Aires'])
  assert.deepEqual(custom.map(c=>c.label),['New York','Buenos Aires'])
  assert.deepEqual(custom.map(c=>c.time),['07:31','09:31'])
})

test('invalid and malformed config is ignored without breaking the clock',()=>{
  assert.equal(normalizeTimeZone('Mars/Olympus'),null)
  assert.equal(normalizeTimeZone('+08:00'),null)
  assert.equal(normalizeTimeZone('  '),null)
  assert.equal(normalizeTimeZone(42),null)
  assert.equal(normalizeTimeZone(' europe/paris '),'europe/paris')

  assert.deepEqual(normalizeTimeZones(['Mars/Olympus','',42,null,'+08:00','America/New_York']),['America/New_York'])
  assert.deepEqual(normalizeTimeZones(['Mars/Olympus','Nowhere/Nope']),[...DEFAULT_TIME_ZONES])
  assert.deepEqual(normalizeTimeZones([]),[...DEFAULT_TIME_ZONES])
  assert.deepEqual(normalizeTimeZones('Asia/Tokyo'),[...DEFAULT_TIME_ZONES])
  assert.deepEqual(normalizeTimeZones(undefined),[...DEFAULT_TIME_ZONES])

  // A partly bad list still shows the valid zones and their times.
  const mixed=at('2026-12-24T12:31',['Not/AZone','Asia/Tokyo'])
  assert.deepEqual(mixed.map(c=>[c.timeZone,c.time]),[['Asia/Tokyo','21:31']])
  // An entirely bad list falls back to the two default clocks.
  assert.deepEqual(at('2026-12-24T12:31',['Not/AZone']).map(c=>c.time),['20:31','04:31'])
})

test('duplicates are dropped and the list is capped',()=>{
  assert.deepEqual(normalizeTimeZones(['Europe/Paris','Europe/Paris','US/Pacific','America/Los_Angeles']),['Europe/Paris','US/Pacific'])
  assert.equal(MAX_TIME_ZONES,4)
  const five=['Europe/Paris','Asia/Tokyo','America/New_York','Africa/Cairo','Australia/Sydney']
  assert.deepEqual(normalizeTimeZones(five),five.slice(0,4))
  assert.equal(at('2026-12-24T12:31',five).length,4)
})

test('day offset is signed and measured from the first clock',()=>{
  assert.equal(dayOffset('2026-12-31','2027-01-01'),1)
  assert.equal(dayOffset('2027-01-01','2026-12-31'),-1)
  assert.equal(dayOffset('2026-03-01','2026-03-01'),0)
  assert.equal(dayOffset('2026-01-01','2026-01-03'),2)

  const eastFirst=at('2026-12-31T16:00',['Asia/Shanghai','America/Los_Angeles'])
  assert.deepEqual(eastFirst.map(c=>c.date),['2027-01-01','2026-12-31'])
  assert.equal(dayOffset(eastFirst[0].date,eastFirst[1].date),-1)
  const westFirst=at('2026-12-31T16:00',['America/Los_Angeles','Asia/Shanghai'])
  assert.equal(dayOffset(westFirst[0].date,westFirst[1].date),1)
  // Two calendar days can separate extreme zones.
  const extreme=at('2026-12-31T10:30',['Pacific/Kiritimati','Pacific/Pago_Pago'])
  assert.deepEqual(extreme.map(c=>c.date),['2027-01-01','2026-12-30'])
  assert.equal(dayOffset(extreme[0].date,extreme[1].date),-2)
})
