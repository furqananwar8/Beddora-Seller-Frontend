'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useRevokeThreePlOverrideMutation, useRunThreePlJobMutation, type ThreePlJob } from '@/services/api/threepl.api'
import { AdjustModal } from './AdjustModal'
import { BudgetPanel } from './BudgetPanel'
import { OverrideModal } from './OverrideModal'
import { ScheduleModal } from './ScheduleModal'
import { SoftCapModal } from './SoftCapModal'
import { ThreePlJobsTable } from './ThreePlJobsTable'
import { ThreePlLiveFeed } from './ThreePlLiveFeed'
import { useThreePlLive } from './useThreePlLive'

/**
 * Settings > Thrive 3PL stats: the month's quota, every 3PL job and its schedule, and each API call as it happens.
 * Schedules saved here are what the dispatcher reads (no deploy); the backend refuses anything past the 499 hard stop.
 */
export const ThreePlStatsScreen: React.FC = () => {
  const ability = useAppAbility()
  const canWrite = ability.can('write', 'settings:threepl-stats')
  const canOverride = ability.can('write', 'settings:threepl-override')
  const { success, failure } = useApiFeedback()
  const { budget, jobs, calls, configured, isLoading, isError } = useThreePlLive()
  const [run] = useRunThreePlJobMutation()
  const [revoke] = useRevokeThreePlOverrideMutation()
  const [runningKey, setRunningKey] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [overriding, setOverriding] = useState<string[] | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const [capping, setCapping] = useState(false)

  if (isLoading || !budget) {
    return isError ? <p className="py-12 text-center text-sm text-danger-600">The 3PL stats could not be loaded.</p> : <div className="flex justify-center py-12"><Spinner /></div>
  }

  const runNow = async (job: ThreePlJob) => {
    setRunningKey(job.key)
    try {
      await run(job.key).unwrap()
      success(`${job.label} queued: watch the live feed`)
    } catch (error) {
      failure(error, `${job.label} could not be started`)
    } finally {
      setRunningKey(null)
    }
  }

  const revokeOverride = async (job: ThreePlJob) => {
    try {
      await revoke(job.key).unwrap()
      success(`Override removed from ${job.label}`)
    } catch (error) {
      failure(error, 'The override could not be removed')
    }
  }

  const editedJob = jobs.find((job) => job.key === editing)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success-700"><i className="h-1.5 w-1.5 rounded-full bg-success-500" />LIVE</span>
          <p className="text-sm text-text-muted">Every call to the 3PL (Extensiv) API, as it happens.</p>
        </div>
        <div className="flex gap-2">
          {canOverride && <Button variant="outline" onClick={() => setCapping(true)}>Soft cap: {budget.softCap}</Button>}
          {canOverride && <Button variant="outline" onClick={() => setAdjusting(true)}>Add manual correction</Button>}
          {canOverride && <Button disabled={budget.state !== 'BLOCKED'} onClick={() => setOverriding([])}>Override…</Button>}
        </div>
      </div>

      {!configured && (
        <div className="rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-800">
          The 3PL keys are not set on the server (THREEPL_CLIENT_ID, THREEPL_CLIENT_SECRET, THREEPL_TPL_GUID, THREEPL_USER_LOGIN_ID), so nothing runs and no call is made. Schedules can still be set here.
        </div>
      )}

      <BudgetPanel budget={budget} jobs={jobs} />
      <ThreePlJobsTable
        jobs={jobs}
        budget={budget}
        configured={configured}
        canWrite={canWrite}
        canOverride={canOverride}
        runningKey={runningKey}
        onEdit={(job) => setEditing(job.key)}
        onRun={runNow}
        onGrant={(job) => setOverriding([job.key])}
        onRevoke={revokeOverride}
      />
      <p className="text-xs text-text-muted">Calls / run includes the auth token and follows the last real run. Facilities and Customers are cached after one manual run, so the stock job does not ask for them again.</p>
      <ThreePlLiveFeed calls={calls} jobs={jobs} />

      {editedJob && <ScheduleModal key={editedJob.version} job={editedJob} jobs={jobs} dailyBudget={budget.dailyBudget} onClose={() => setEditing(null)} />}
      {overriding && <OverrideModal budget={budget} jobs={jobs} initialKeys={overriding} onClose={() => setOverriding(null)} />}
      {adjusting && <AdjustModal budget={budget} onClose={() => setAdjusting(false)} />}
      {capping && <SoftCapModal budget={budget} onClose={() => setCapping(false)} />}
    </div>
  )
}
