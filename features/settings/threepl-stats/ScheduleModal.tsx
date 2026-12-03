'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { Switch } from '@/components/switch/Switch'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { usePreviewThreePlScheduleMutation, useSaveThreePlScheduleMutation, type ThreePlJob, type ThreePlPlan } from '@/services/api/threepl.api'
import { cn } from '@/utils/cn'
import { formatInterval } from './threePlFormat'

const MIN_INTERVAL = 30
const DAY = 1440
const PRESETS = [60, 120, 240, 360, 720, 1440]

const schema = z.object({
  hours: z.string().regex(/^\d{1,3}$/, 'Hours: digits only'),
  minutes: z.string().regex(/^\d{1,2}$/, 'Minutes: digits only').refine((value) => Number(value) < 60, 'Minutes: 0 to 59'),
  runsPerDay: z.string(),
  enabled: z.boolean(),
  locked: z.boolean(),
})
type FormValues = z.infer<typeof schema>

const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max)
const toMinutes = (values: Pick<FormValues, 'hours' | 'minutes'>) => (Number(values.hours) || 0) * 60 + (Number(values.minutes) || 0)
const runsOf = (minutes: number) => String(Math.round((DAY / minutes) * 100) / 100)

const Cell: React.FC<{ changed?: boolean; children: React.ReactNode }> = ({ changed, children }) => <td className={cn('px-2 py-1.5 text-center', changed && 'bg-warning-50 font-semibold')}>{children}</td>

/** Edit schedule: runs a day or an interval (they follow each other), with a live preview of what the other jobs would become. */
export const ScheduleModal: React.FC<{ job: ThreePlJob; jobs: ThreePlJob[]; dailyBudget: number; onClose: () => void }> = ({ job, jobs, dailyBudget, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [preview] = usePreviewThreePlScheduleMutation()
  const [save, { isLoading: saving }] = useSaveThreePlScheduleMutation()
  const [plan, setPlan] = useState<ThreePlPlan | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)

  const start = job.intervalMinutes ?? 360
  const { register, watch, setValue, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { hours: String(Math.floor(start / 60)), minutes: String(start % 60), runsPerDay: runsOf(start), enabled: job.enabled, locked: job.locked },
  })
  const values = watch()
  const interval = toMinutes(values)
  const validInterval = interval >= MIN_INTERVAL && /^\d+$/.test(values.hours) && /^\d+$/.test(values.minutes) && Number(values.minutes) < 60

  // Preview as the values change (debounced): the server runs the same planner it saves with
  useEffect(() => {
    if (!validInterval) return
    const timer = setTimeout(() => {
      preview({ jobKey: job.key, intervalMinutes: interval, enabled: values.enabled, locked: values.locked })
        .unwrap()
        .then((result) => {
          setPlan(result)
          setPreviewError(null)
        })
        .catch(() => setPreviewError('The preview could not be calculated'))
    }, 300)
    return () => clearTimeout(timer)
  }, [validInterval, interval, values.enabled, values.locked, job.key, preview])

  const setInterval = (minutes: number) => {
    setValue('hours', String(Math.floor(minutes / 60)))
    setValue('minutes', String(minutes % 60))
    setValue('runsPerDay', runsOf(minutes))
  }
  const onRuns = (raw: string) => {
    const runs = Number(raw.replace(/[^\d.]/g, ''))
    setValue('runsPerDay', raw.replace(/[^\d.]/g, ''))
    if (runs > 0) {
      const minutes = Math.ceil(DAY / runs)
      setValue('hours', String(Math.floor(minutes / 60)))
      setValue('minutes', String(minutes % 60))
    }
  }

  const rows = useMemo(() => (plan ? plan.jobs.filter((planned) => jobs.some((existing) => existing.key === planned.key && existing.kind === 'scheduled' && existing.implemented)) : []), [plan, jobs])
  const allocated = plan ? plan.jobs.reduce((sum, planned) => sum + planned.callsPerDay, 0) : 0
  const canApply = validInterval && plan?.feasible && !saving

  const submit = handleSubmit(async (form) => {
    try {
      await save({ jobKey: job.key, intervalMinutes: toMinutes(form), enabled: form.enabled, locked: form.locked, version: job.version }).unwrap()
      success('Schedule saved')
      onClose()
    } catch (error) {
      failure(error, 'The schedule could not be saved')
    }
  })

  return (
    <Modal isOpen onClose={onClose} title={`Edit schedule · ${job.label}`} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="font-mono text-xs text-text-muted">{job.endpoint} · {job.callsPerRun} calls per run (token + data)</p>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Runs per day" htmlFor="tp-runs">
            <input id="tp-runs" inputMode="decimal" className={fieldClass()} value={values.runsPerDay} onChange={(event) => onRuns(event.target.value)} />
          </FormField>
          <FormField label="…or every (digits only)" error={formState.errors.hours?.message ?? formState.errors.minutes?.message}>
            <div className="flex items-center gap-2">
              <input aria-label="Hours" inputMode="numeric" className={cn(fieldClass(), 'w-16 text-center')} {...register('hours', { onChange: (event) => { event.target.value = digits(event.target.value, 3); setValue('runsPerDay', runsOf(toMinutes({ hours: event.target.value, minutes: values.minutes }) || DAY)) } })} />
              <span className="text-sm text-text-muted">h</span>
              <input aria-label="Minutes" inputMode="numeric" className={cn(fieldClass(), 'w-16 text-center')} {...register('minutes', { onChange: (event) => { event.target.value = digits(event.target.value, 2); setValue('runsPerDay', runsOf(toMinutes({ hours: values.hours, minutes: event.target.value }) || DAY)) } })} />
              <span className="text-sm text-text-muted">m</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((minutes) => (
                <button key={minutes} type="button" onClick={() => setInterval(minutes)} className={cn('rounded-full border px-2.5 py-0.5 text-xs', interval === minutes ? 'border-secondary-900 bg-secondary-900 text-white' : 'border-border text-text-muted hover:bg-secondary-50')}>
                  {formatInterval(minutes)}
                </button>
              ))}
            </div>
          </FormField>
        </div>
        {!validInterval && <p className="text-xs text-danger-600">The interval must be at least {MIN_INTERVAL} minutes.</p>}
        <p className="text-xs text-text-muted">Next run = last run + this interval (never earlier than a minute from now).</p>

        <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <label className="flex items-center gap-3"><Switch checked={values.enabled} onCheckedChange={(checked) => setValue('enabled', checked)} />Scheduled (turn off to pause this job and free its calls)</label>
          <label className="flex items-center gap-3"><Switch checked={values.locked} onCheckedChange={(checked) => setValue('locked', checked)} />Lock: the planner never takes calls from this job when you change another</label>
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold">Budget preview <span className="font-normal text-text-muted">· daily budget {dailyBudget}</span></p>
          {previewError && <p className="text-xs text-danger-600">{previewError}</p>}
          {plan && (
            <>
              <table className="w-full text-xs">
                <thead className="text-text-muted"><tr><th className="px-2 py-1 text-left font-medium">Job</th><th className="px-2 py-1 font-medium">Runs / day</th><th className="px-2 py-1 font-medium">Every</th><th className="px-2 py-1 font-medium">Calls / day</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {rows.map((planned) => {
                    const before = jobs.find((existing) => existing.key === planned.key)!
                    const moved = planned.callsPerDay !== before.callsPerDay
                    return (
                      <tr key={planned.key} className={cn(planned.key === job.key && 'bg-warning-50')}>
                        <td className="px-2 py-1.5 font-medium">{before.label}</td>
                        <Cell changed={moved}>{before.runsPerDay ? Math.round(before.runsPerDay * 100) / 100 : '–'}{moved && <> → {planned.runsPerDay ? Math.round(planned.runsPerDay * 100) / 100 : '–'}</>}</Cell>
                        <Cell changed={moved}>{formatInterval(before.intervalMinutes)}{moved && <> → {formatInterval(planned.intervalMinutes)}</>}</Cell>
                        <Cell changed={moved}>{before.callsPerDay}{moved && <> → {planned.callsPerDay}</>}</Cell>
                      </tr>
                    )
                  })}
                  <tr><td className="px-2 py-1.5 text-text-muted">Spare</td><td /><td /><Cell>{plan.spare}</Cell></tr>
                </tbody>
              </table>
              <p className="mt-2 text-sm font-semibold">{allocated} of {dailyBudget} calls allocated</p>
              {!plan.feasible && (
                <p className="mt-1 rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-800">
                  That needs {plan.requestedCallsPerDay} calls a day, but at most {plan.grantedCallsPerDay} are possible because the other jobs are at their minimum or locked. Pause or unlock a job to free its calls.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!canApply} isLoading={saving}>Apply schedule</Button>
        </div>
      </form>
    </Modal>
  )
}
