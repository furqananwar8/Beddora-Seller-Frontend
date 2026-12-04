'use client'

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAdjustThreePlUsageMutation, type ThreePlBudget } from '@/services/api/threepl.api'

const schema = z.object({
  calls: z.string().regex(/^-?\d+$/, 'Whole calls only').refine((value) => Number(value) !== 0, 'Enter a number of calls'),
  note: z.string().trim().min(3, 'A note is required').max(200),
})
type FormValues = z.infer<typeof schema>

/** Adds calls made outside the app (a Postman test, a script) to the month's count, or takes some off when over-counted. */
export const AdjustModal: React.FC<{ budget: ThreePlBudget; onClose: () => void }> = ({ budget, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [adjust, { isLoading }] = useAdjustThreePlUsageMutation()
  const { register, handleSubmit, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { calls: '', note: '' } })

  const submit = handleSubmit(async (form) => {
    try {
      await adjust({ calls: Number(form.calls), note: form.note }).unwrap()
      success('Count corrected')
      onClose()
    } catch (error) {
      failure(error, 'The count could not be corrected')
    }
  })

  return (
    <Modal isOpen onClose={onClose} title="Add a manual correction" size="md">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-text-muted">The 3PL counts every call against the monthly quota, including ones made outside this app. {budget.used} calls are counted this month. Use a negative number to take calls off.</p>
        <FormField label="Calls to add" htmlFor="tp-adjust" required error={formState.errors.calls?.message}>
          <input id="tp-adjust" type="number" className={fieldClass(formState.errors.calls?.message)} {...register('calls')} />
        </FormField>
        <FormField label="Note" htmlFor="tp-note" required error={formState.errors.note?.message}>
          <input id="tp-note" className={fieldClass(formState.errors.note?.message)} placeholder="e.g. Postman key test on Dec 2" {...register('note')} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={isLoading}>Save correction</Button>
        </div>
      </form>
    </Modal>
  )
}
