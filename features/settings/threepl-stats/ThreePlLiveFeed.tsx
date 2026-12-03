'use client'

import React from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import type { ThreePlCall, ThreePlJob } from '@/services/api/threepl.api'
import { cn } from '@/utils/cn'
import { formatClock } from './threePlFormat'

const HEAD = 'px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-3 py-2 align-middle text-sm'

const REFUSED: Record<string, string> = { HARD_STOP: 'hard stop', CHAIN_BLOCKED: 'blocked', NOT_STARTED: 'not started', DEFERRED: 'deferred' }

const Outcome: React.FC<{ call: ThreePlCall }> = ({ call }) => {
  if (call.outcome === 'correction') return <StatusBadge label={`${call.count > 0 ? '+' : ''}${call.count} correction`} tone="info" />
  if (call.outcome !== 'sent') return <StatusBadge label={REFUSED[call.outcome] ?? call.outcome} tone="neutral" />
  if (call.status === null) return <StatusBadge label="no answer" tone="danger" />
  return <StatusBadge label={String(call.status)} tone={call.ok ? 'success' : 'danger'} />
}

/** Every attempt to call the 3PL, newest first. Refused attempts are greyed: they cost nothing. */
export const ThreePlLiveFeed: React.FC<{ calls: ThreePlCall[]; jobs: ThreePlJob[] }> = ({ calls, jobs }) => {
  const labelOf = (key: string | null) => jobs.find((job) => job.key === key)?.label ?? key ?? '–'
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <p className="text-sm font-semibold">Live feed</p>
        <p className="text-xs text-text-muted">newest first · over SSE</p>
      </div>
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full min-w-[760px]">
          <thead className="sticky top-0 bg-surface">
            <tr>
              <th className={HEAD}>Time</th>
              <th className={HEAD}>Job</th>
              <th className={HEAD}>Request</th>
              <th className={HEAD}>Status</th>
              <th className={HEAD}>ms</th>
              <th className={HEAD}>Trigger</th>
              <th className={cn(HEAD, 'text-right')}>Used after</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {calls.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-text-muted">No call has been made yet. Calls appear here the moment they happen.</td></tr>
            )}
            {calls.map((call) => (
              <tr key={call.id} className={cn(call.outcome !== 'sent' && call.outcome !== 'correction' && 'text-text-muted')}>
                <td className={cn(CELL, 'font-mono text-xs')}>{formatClock(call.at)}</td>
                <td className={CELL}>{labelOf(call.jobKey)}</td>
                <td className={cn(CELL, 'font-mono text-xs')} title={call.note ?? undefined}>{call.method} {call.path}</td>
                <td className={CELL}><Outcome call={call} /></td>
                <td className={CELL}>{call.durationMs ?? '–'}</td>
                <td className={CELL}>{call.trigger}</td>
                <td className={cn(CELL, 'text-right font-semibold')}>{call.usedAfter}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
