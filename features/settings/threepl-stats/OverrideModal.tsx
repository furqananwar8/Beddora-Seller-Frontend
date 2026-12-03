'use client'

import React, { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useGrantThreePlOverrideMutation, type ThreePlBudget, type ThreePlJob } from '@/services/api/threepl.api'

const schema = z.object({
  calls: z.string().regex(/^\d+$/, 'Whole calls only').refine((value) => Number(value) >= 1, 'At least 1 call'),
  reason: z.string().trim().min(3, 'A reason is required').max(200),
})
type FormValues = z.infer<typeof schema>

/**
 * Lets chosen jobs make calls past the soft cap. Each gets the same allowance, spent call by call; together the
 * allowances can never exceed what is left under the hard stop, and the backend refuses more than that.
 */
export const OverrideModal: React.FC<{ budget: ThreePlBudget; jobs: ThreePlJob[]; initialKeys: string[]; onClose: () => void }> = ({ budget, jobs, initialKeys, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [grant, { isLoading }] = useGrantThreePlOverrideMutation()
  const overridable = jobs.filter((job) => job.implemented)
  const [picked, setPicked] = useState<string[]>(initialKeys)
  const { register, handleSubmit, watch, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { calls: '4', reason: '' } })

  // What is left under the hard stop once the other jobs' open allowances are set aside
  const room = useMemo(() => budget.leftHard - jobs.filter((job) => !picked.includes(job.key)).reduce((sum, job) => sum + job.overrideRemaining, 0), [budget.leftHard, jobs, picked])
  const calls = Number(watch('calls')) || 0
  const tooMany = picked.length > 0 && calls * picked.length > room

  const submit = handleSubmit(async (form) => {
    try {
      await grant({ jobKeys: picked, calls: Number(form.calls), reason: form.reason }).unwrap()
      success('Override granted')
      onClose()
    } catch (error) {
      failure(error, 'The override could not be granted')
    }
  })

  return (
    <Modal isOpen onClose={onClose} title="Override the chain block" size="md">
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {budget.used} of {budget.softCap} calls are used. {budget.leftHard} calls are left under the hard stop of {budget.hardCap}; the allowances you give come out of them and expire at the end of the month.
        </p>
        <FormField label="Jobs that may go on">
          <div className="space-y-1.5">
            {overridable.map((job) => (
              <label key={job.key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={picked.includes(job.key)} onChange={(event) => setPicked((current) => (event.target.checked ? [...current, job.key] : current.filter((key) => key !== job.key)))} />
                {job.label}
              </label>
            ))}
          </div>
        </FormField>
        <FormField label="Allowance per job (calls)" htmlFor="tp-allow" error={formState.errors.calls?.message ?? (tooMany ? `Only ${Math.max(0, room)} calls are left for these jobs` : undefined)}>
          <input id="tp-allow" type="number" min={1} className={fieldClass(formState.errors.calls?.message)} {...register('calls')} />
        </FormField>
        <FormField label="Reason" htmlFor="tp-reason" required error={formState.errors.reason?.message}>
          <input id="tp-reason" className={fieldClass(formState.errors.reason?.message)} placeholder="e.g. need stock before Monday" {...register('reason')} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" disabled={picked.length === 0 || tooMany} isLoading={isLoading}>Grant override</Button>
        </div>
      </form>
    </Modal>
  )
}
