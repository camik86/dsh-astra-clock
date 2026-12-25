/**
 * dsh-astra-clock — Host half.
 *
 * The clock is drawn by the browser bundle (`client.js`). This half declares the
 * volatile `timeZones` setting so DSH validates the row config and syncs its
 * value live to the client face without remounting the widget.
 */
import Schema from '@deepseek-ai/schemastery'
import { DEFAULT_TIME_ZONES } from './time.js'

export const Config = Schema.object({
  timeZones: Schema.array(Schema.string())
    .default([...DEFAULT_TIME_ZONES])
    .volatile()
    .description('IANA time zones shown above New Session, in order (1–4). Defaults to Beijing (Asia/Shanghai) and San José (America/Los_Angeles); names the runtime does not know are skipped by the widget.'),
})

/** No Host-side behaviour: the Client face owns all timers, styles and rendering. */
export function apply() {}
