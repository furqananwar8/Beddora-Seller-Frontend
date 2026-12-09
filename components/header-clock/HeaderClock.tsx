'use client'

import React from 'react'
import { Clock } from 'lucide-react'
import { formatInTimeZone } from 'date-fns-tz'

const LA_TZ = 'America/Los_Angeles'

/** Karachi has no short name in the browser's data (it prints GMT+5), so PKT is spelled out; Canada is Eastern time (Toronto), zzz gives EST or EDT. */
const SECONDARY = [
  { zone: 'Asia/Karachi', label: () => 'PKT' },
  { zone: 'America/Toronto', label: (now: Date) => formatInTimeZone(now, 'America/Toronto', 'zzz') },
] as const

const Dot = () => <span aria-hidden className="mx-2 hidden h-[3px] w-[3px] rounded-full bg-text-muted xl:inline-block" />

/** One line (the smaller zones only from xl up, where the header has room): the main time (PST, with the date) in bold, then PKT and Canada time smaller. */
export const HeaderClock: React.FC = () => {
  const [now, setNow] = React.useState<Date | null>(null)

  React.useEffect(() => {
    setNow(new Date())
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  if (!now) return null

  return (
    <div className="flex items-center rounded-lg border border-border bg-secondary-50 px-3 py-1.5 tabular-nums">
      <Clock size={16} strokeWidth={2} className="mr-2 shrink-0 text-text-muted" aria-hidden />
      <span className="whitespace-nowrap text-sm font-medium text-text-secondary">{formatInTimeZone(now, LA_TZ, 'EEE, MMM d, h:mm a zzz')}</span>
      {SECONDARY.map(({ zone, label }) => (
        <React.Fragment key={zone}>
          <Dot />
          <span className="hidden whitespace-nowrap text-xs text-text-muted xl:inline">
            {formatInTimeZone(now, zone, 'h:mm a')} {label(now)}
          </span>
        </React.Fragment>
      ))}
    </div>
  )
}
