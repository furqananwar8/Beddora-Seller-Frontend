'use client'

import React from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import type { ThreePlBudget, ThreePlJob } from '@/services/api/threepl.api'
import { cn } from '@/utils/cn'
import { JOB_COLORS, STATE_LABEL, STATE_TONE } from './threePlFormat'

const Tile: React.FC<{ label: string; value: React.ReactNode; hint: string; tone?: 'danger' }> = ({ label, value, hint, tone }) => (
  <div className={cn('rounded-lg border bg-surface px-3 py-2', tone === 'danger' ? 'border-danger-200 bg-danger-50' : 'border-border')}>
    <p className="text-xs text-text-muted">{label}</p>
    <p className={cn('text-2xl font-semibold', tone === 'danger' && 'text-danger-700')}>{value}</p>
    <p className="text-xs text-text-muted">{hint}</p>
  </div>
)

/** The 0 to 500 bar: calm, watch, blocked and hard-stop bands, the calls used so far on top, and the thresholds named under it. */
const Gauge: React.FC<{ budget: ThreePlBudget }> = ({ budget }) => {
  const at = (calls: number) => `${(calls / budget.quota) * 100}%`
  const watchAt = Math.floor(budget.softCap * 0.8)
  return (
    <div className="mt-3">
      <div className="relative h-4 overflow-hidden rounded-full bg-success-100">
        <div className="absolute inset-y-0 bg-warning-100" style={{ left: at(watchAt), width: `calc(${at(budget.softCap)} - ${at(watchAt)})` }} />
        <div className="absolute inset-y-0 bg-danger-200" style={{ left: at(budget.softCap), width: `calc(${at(budget.hardCap)} - ${at(budget.softCap)})` }} />
        <div className="absolute inset-y-0 right-0 bg-danger-900" style={{ left: at(budget.hardCap) }} />
        <div className="absolute inset-y-0 left-0 bg-secondary-900 transition-all" style={{ width: at(Math.min(budget.used, budget.quota)) }} />
      </div>
      <div className="relative mt-1 h-10 text-[11px] text-text-muted">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2 text-center leading-tight" style={{ left: at(watchAt) }}>{watchAt}<br />80% · watch</span>
        <span className="absolute -translate-x-full whitespace-nowrap text-right leading-tight" style={{ left: at(budget.softCap) }}>{budget.softCap} · <b className="text-danger-600">chain blocks</b></span>
        <span className="absolute right-0 top-4 whitespace-nowrap text-right leading-tight">{budget.hardCap} · <b className="text-danger-800">hard stop</b> · {budget.quota} quota</span>
      </div>
    </div>
  )
}

/** Today's daily budget split by job: what each is planned to spend, with a marker for what was spent. */
const DailyPlan: React.FC<{ budget: ThreePlBudget; jobs: ThreePlJob[] }> = ({ budget, jobs }) => {
  const planned = jobs.filter((job) => job.callsPerDay > 0)
  const spare = Math.max(0, budget.dailyBudget - planned.reduce((sum, job) => sum + job.callsPerDay, 0))
  const share = (calls: number) => `${(calls / Math.max(1, budget.dailyBudget)) * 100}%`
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Today's {budget.dailyBudget} calls by job</p>
        <p className="text-xs text-text-muted">{budget.today} spent · {Math.max(0, budget.dailyBudget - budget.today)} left today</p>
      </div>
      <div className="relative mt-2 flex h-4 overflow-hidden rounded bg-secondary-100">
        {planned.map((job) => (
          <div key={job.key} className={cn('h-full', JOB_COLORS[jobs.indexOf(job) % JOB_COLORS.length])} style={{ width: share(job.callsPerDay) }} title={`${job.label}: ${job.callsPerDay} calls a day`} />
        ))}
        {spare > 0 && <div className="h-full bg-secondary-200" style={{ width: share(spare) }} title={`Spare: ${spare}`} />}
        <div className="absolute inset-y-0 border-l-2 border-white/90" style={{ left: share(Math.min(budget.today, budget.dailyBudget)) }} />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        {planned.map((job) => (
          <span key={job.key} className="inline-flex items-center gap-1.5"><i className={cn('h-2 w-2 rounded-sm', JOB_COLORS[jobs.indexOf(job) % JOB_COLORS.length])} />{job.label} · {job.callsPerDay}</span>
        ))}
        {spare > 0 && <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-secondary-200" />Spare · {spare}</span>}
        <span>White line = spent so far</span>
      </div>
    </div>
  )
}

const BANNER: Partial<Record<ThreePlBudget['state'], (budget: ThreePlBudget) => string>> = {
  WATCH: (b) => `${b.leftSoft} calls are left before the chain blocks at ${b.softCap}. Jobs still run by themselves.`,
  BLOCKED: (b) => `All scheduled runs are stopped. ${b.leftHard} calls are left under the hard stop; only a job you override may go on.`,
  HARD_STOP: (b) => `${b.hardCap} calls used: nothing can pass, not even an override or Run now. It lifts when the month resets on ${b.resetsOn}, or after a correction of the count.`,
}

export const BudgetPanel: React.FC<{ budget: ThreePlBudget; jobs: ThreePlJob[] }> = ({ budget, jobs }) => (
  <div className="space-y-3">
    <div className="flex items-center gap-2">
      <StatusBadge label={STATE_LABEL[budget.state]} tone={STATE_TONE[budget.state]} />
      <span className="text-xs text-text-muted">Month {budget.month} · resets {budget.resetsOn}</span>
    </div>
    {BANNER[budget.state] && (
      <div className={cn('rounded-lg px-3 py-2 text-sm', budget.state === 'WATCH' ? 'bg-warning-50 text-warning-800' : 'bg-danger-50 text-danger-800')}>{BANNER[budget.state]!(budget)}</div>
    )}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Tile label="Used this month" value={budget.used} hint={`of ${budget.softCap} · ${Math.round((budget.used / budget.quota) * 100)}% of ${budget.quota}`} />
      <Tile label={`Left until ${budget.softCap}`} value={budget.leftSoft} hint="chain blocks after that" />
      <Tile label={`Left until ${budget.hardCap}`} value={budget.leftHard} hint="hard stop, cannot be passed" tone="danger" />
      <Tile label="Today" value={`${budget.today} / ${budget.dailyBudget}`} hint="recomputed each midnight" />
      <Tile label="Days left" value={budget.daysLeft} hint={`incl. today · pace ${budget.paceDelta > 0 ? '+' : ''}${budget.paceDelta}`} />
    </div>
    <div className="rounded-lg border border-border bg-surface px-4 pt-1"><Gauge budget={budget} /></div>
    <DailyPlan budget={budget} jobs={jobs} />
  </div>
)
