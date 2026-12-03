'use client'

import React from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Switch } from '@/components/switch/Switch'
import { Button } from '@/design-system/buttons'
import type { ThreePlBudget, ThreePlJob } from '@/services/api/threepl.api'
import { cn } from '@/utils/cn'
import { formatInterval, formatWhen, lastRunBadge } from './threePlFormat'

const HEAD = 'px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-3 py-2.5 align-middle text-sm'

interface Props {
  jobs: ThreePlJob[]
  budget: ThreePlBudget
  configured: boolean
  canWrite: boolean
  canOverride: boolean
  runningKey: string | null
  onEdit: (job: ThreePlJob) => void
  onRun: (job: ThreePlJob) => void
  onGrant: (job: ThreePlJob) => void
  onRevoke: (job: ThreePlJob) => void
}

/** Every 3PL job: its schedule, its share of the daily budget, its override and its last run. */
export const ThreePlJobsTable: React.FC<Props> = ({ jobs, budget, configured, canWrite, canOverride, runningKey, onEdit, onRun, onGrant, onRevoke }) => {
  const blocked = budget.state === 'BLOCKED'
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[920px]">
        <thead className="border-b border-border">
          <tr>
            <th className={HEAD}>Job</th>
            <th className={HEAD}>Calls / run</th>
            <th className={HEAD}>Every</th>
            <th className={HEAD}>Next run</th>
            <th className={HEAD}>Runs / day</th>
            <th className={HEAD}>Calls / day</th>
            <th className={HEAD}>Override</th>
            <th className={HEAD}>Last run</th>
            <th className={HEAD} />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {jobs.map((job) => {
            const last = lastRunBadge(job.lastStatus, job.lastCalls)
            const overridden = job.overrideRemaining > 0
            return (
              <tr key={job.key} className={cn(!job.implemented && 'text-text-muted')}>
                <td className={CELL}>
                  <p className="font-medium">{job.label} {!job.implemented && <StatusBadge label="planned" tone="neutral" className="ml-1" />}{job.locked && <span title="Locked: the planner never takes calls from it"> 🔒</span>}{job.implemented && job.kind === 'scheduled' && !job.enabled && <StatusBadge label="paused" tone="warning" className="ml-1" />}</p>
                  <p className="font-mono text-xs text-text-muted">{job.endpoint}</p>
                </td>
                <td className={CELL}>{job.callsPerRun}</td>
                <td className={CELL}>{job.kind === 'manual' ? 'manual only' : job.enabled ? formatInterval(job.intervalMinutes) : '–'}</td>
                <td className={CELL}>{job.enabled && job.kind === 'scheduled' ? formatWhen(job.nextRunAt) : '–'}</td>
                <td className={CELL}>{job.runsPerDay ? Math.round(job.runsPerDay * 100) / 100 : 0}</td>
                <td className={cn(CELL, 'font-semibold')}>{job.callsPerDay}</td>
                <td className={CELL}>
                  {job.implemented ? (
                    <span className="inline-flex items-center gap-2" title={blocked ? undefined : `Opens once ${budget.softCap} calls are used`}>
                      <Switch size="sm" checked={overridden} disabled={!canOverride || (!blocked && !overridden)} onCheckedChange={(checked) => (checked ? onGrant(job) : onRevoke(job))} aria-label={`Override ${job.label}`} />
                      {overridden && <span className="text-xs text-danger-700">{job.overrideRemaining} calls left</span>}
                    </span>
                  ) : '–'}
                </td>
                <td className={CELL}>{job.implemented ? <StatusBadge label={last.label} tone={last.tone} /> : '–'}</td>
                <td className={cn(CELL, 'whitespace-nowrap text-right')}>
                  {job.implemented && job.kind === 'scheduled' && canWrite && <Button size="sm" variant="ghost" onClick={() => onEdit(job)}>Edit schedule</Button>}
                  {job.implemented && canWrite && (
                    <Button size="sm" variant="outline" disabled={!configured || budget.state === 'HARD_STOP' || (blocked && !overridden)} isLoading={runningKey === job.key} onClick={() => onRun(job)}>
                      Run now
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
