'use client'

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useChangeThreePlSoftCapMutation, type ThreePlBudget } from '@/services/api/threepl.api'

const schema = z.object({ softCap: z.string().regex(/^\d+$/, 'Whole calls only') })
type FormValues = z.infer<typeof schema>

/** Where the chain of scheduled runs stops. It can be moved from 1 up to one below the hard stop, which no setting can change. */
export const SoftCapModal: React.FC<{ budget: ThreePlBudget; onClose: () => void }> = ({ budget, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [change, { isLoading }] = useChangeThreePlSoftCapMutation()
  const max = budget.hardCap - 1
  const { register, handleSubmit, watch, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { softCap: String(budget.softCap) } })

  const value = Number(watch('softCap'))
  const valid = Number.isInteger(value) && value >= 1 && value <= max
  // The daily budget the new cap would give: what is left under it, shared over the days left
  const dailyBudget = valid ? Math.max(0, Math.floor((value - (budget.used - budget.today)) / Math.max(1, budget.daysLeft))) : null

  const submit = handleSubmit(async (form) => {
    try {
      await change(Number(form.softCap)).unwrap()
      success('Soft cap saved')
      onClose()
    } catch (error) {
      failure(error, 'The soft cap could not be saved')
    }
  })

  return (
    <Modal isOpen onClose={onClose} title="Change the soft cap" size="md">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-text-muted">
          At the soft cap every scheduled run stops, and only a job you override may go on. The hard stop of {budget.hardCap} cannot be changed or passed, so the soft cap can be at most {max}.
        </p>
        <FormField label={`Soft cap (1 to ${max})`} htmlFor="tp-soft" error={formState.errors.softCap?.message ?? (!valid ? `Enter a number from 1 to ${max}` : undefined)}>
          <input id="tp-soft" inputMode="numeric" className={fieldClass(formState.errors.softCap?.message)} {...register('softCap')} />
        </FormField>
        {valid && (
          <div className="rounded-lg bg-secondary-50 px-3 py-2 text-sm">
            <p>Daily budget would become <b>{dailyBudget}</b> calls (now {budget.dailyBudget}).</p>
            {value <= budget.used && <p className="mt-1 text-danger-700">{budget.used} calls are already used, so the chain would block as soon as you save.</p>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!valid || value === budget.softCap} isLoading={isLoading}>Save soft cap</Button>
        </div>
      </form>
    </Modal>
  )
}
