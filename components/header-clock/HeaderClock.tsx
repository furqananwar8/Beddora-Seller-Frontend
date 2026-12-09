'use client'

import React from 'react'
import { Clock } from 'lucide-react'
import { formatInTimeZone } from 'date-fns-tz'

const LA_TZ = 'America/Los_Angeles'
const FULL = 'EEE, MMM d, h:mm a'

/** Smaller times under the main one. Karachi has no short name in the browser's data (it prints GMT+5), so PKT is spelled out. */
const SECONDARY = [
  { zone: 'Asia/Karachi', label: () => 'PKT' },
  // Canada here is Eastern time (Toronto); zzz gives EST in winter, EDT in summer
  { zone: 'America/Toronto', label: (now: Date) => formatInTimeZone(now, 'America/Toronto', 'zzz') },
] as const

export const HeaderClock: React.FC = () => {
  const [now, setNow] = React.useState<Date | null>(null)

  React.useEffect(() => {
    setNow(new Date())
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  if (!now) return null

  return (
    <div className="flex items-center gap-2 rounded-md bg-surface-secondary px-3 py-1">
      <Clock size={16} strokeWidth={2} className="shrink-0 text-text-muted" aria-hidden />
      <div className="flex flex-col leading-tight tabular-nums">
        <span className="whitespace-nowrap text-sm font-medium text-text-secondary">{formatInTimeZone(now, LA_TZ, `${FULL} zzz`)}</span>
        {SECONDARY.map(({ zone, label }) => (
          <span key={zone} className="whitespace-nowrap text-[11px] text-text-muted">
            {formatInTimeZone(now, zone, FULL)} {label(now)}
          </span>
        ))}
      </div>
    </div>
  )
}
