// Pure time-zone helpers shared by the browser widget and its tests.

/** Zones shown before anything is configured: the original Beijing / San José pair. */
export const DEFAULT_TIME_ZONES = Object.freeze(['Asia/Shanghai', 'America/Los_Angeles'])

/** Friendly names for the two original clocks, keyed by canonical IANA identifier. */
const CUSTOM_ZONE_LABELS = Object.freeze({
  'asia/shanghai': '北京',
  'america/los_angeles': 'San José',
})

/** Upper bound that keeps the compact sidebar row readable. */
export const MAX_TIME_ZONES = 4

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
export function normalizeTimeZone(value) {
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
export function zoneLabel(timeZone) {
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
export function normalizeTimeZones(value) {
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
export function clocks(now = Date.now(), timeZones = DEFAULT_TIME_ZONES) {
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
export function dayOffset(fromDate, toDate) {
  const day = date => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY_MS }
  return Math.round(day(toDate) - day(fromDate))
}

export function watchMinute(refresh, env=globalThis) {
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
