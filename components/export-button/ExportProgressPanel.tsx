'use client'

import React, { useEffect, useState } from 'react'
import type { ExportProgress } from '@/hooks/useReportExport'

/** "12s", "1m 05s": the time left in the words of a download. */
export const formatEta = (seconds: number): string => (seconds < 60 ? `${Math.max(1, Math.round(seconds))}s` : `${Math.floor(seconds / 60)}m ${String(Math.round(seconds % 60)).padStart(2, '0')}s`)

/** Seconds left, read off the pace so far; null until there is enough progress to tell. */
export const etaSeconds = (percent: number, startedAt: number, now: number): number | null =>
  percent >= 5 && percent < 100 ? ((now - startedAt) / 1000) * ((100 - percent) / percent) : null

/** Re-renders each second while `active`, so the time left keeps moving between progress events. */
const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

/** A download's bar for a running export: what it is doing, how far it is and about how long is left. */
export const ExportProgressPanel: React.FC<{ progress: ExportProgress; noun: string }> = ({ progress, noun }) => {
  const now = useNow(true)
  const eta = etaSeconds(progress.percent, progress.startedAt, now)
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      {progress.startedBy && <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">{progress.startedBy} is already exporting this. You will get the same file as soon as it is ready, nothing is built twice.</p>}
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-text-primary">{progress.stage}</span>
        <span className="tabular-nums text-text-muted">{progress.percent}%{eta !== null && ` · about ${formatEta(eta)} left`}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label={`Preparing your ${noun}`}>
        <div className="h-full rounded-full bg-primary-600 transition-[width] duration-500" style={{ width: `${progress.percent}%` }} />
      </div>
      {progress.note && <p className="text-xs text-text-muted">{progress.note}</p>}
      <p className="text-xs text-text-muted">It downloads by itself when it is ready. You can close this and keep working.</p>
    </div>
  )
}
