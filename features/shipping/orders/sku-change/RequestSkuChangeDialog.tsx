'use client'

import React from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useRequestSkuChangeMutation } from '@/services/api/skuChange.api'
import type { SkuChangeTarget } from './useSkuChange'

const REASON_MAX = 200
const schema = z.object({
  reason: z.string().trim().min(3, 'Tell the approver why the SKU must change').max(REASON_MAX, `Keep it within ${REASON_MAX} characters`),
  files: z.array(z.custom<File>()).max(5, 'Up to 5 files'),
})
type Values = z.infer<typeof schema>

export const RequestSkuChangeDialog: React.FC<{ target: SkuChangeTarget | null; onClose: () => void }> = ({ target, onClose }) => (
  <Modal isOpen={!!target} onClose={onClose} title="Request SKU change" size="md">
    {target && <RequestForm key={`${target.row.orderId}:${target.line.lineNumber}`} target={target} onClose={onClose} />}
  </Modal>
)

const RequestForm: React.FC<{ target: SkuChangeTarget; onClose: () => void }> = ({ target: { row, line }, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [request, { isLoading }] = useRequestSkuChangeMutation()
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { reason: '', files: [] } })
  const length = watch('reason').length

  const submit = handleSubmit(async (values) => {
    const body = new FormData()
    Object.entries({ channel: row.channel, market: row.market, orderId: row.orderId, lineNumber: line.lineNumber, reason: values.reason.trim() }).forEach(([key, value]) => body.append(key, value))
    values.files.forEach((file) => body.append('files', file))
    try {
      await request(body).unwrap()
      success('SKU change requested. The approvers have been told.')
      onClose()
    } catch (error) {
      failure(error, 'Could not send the request')
    }
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="rounded-lg border border-border bg-secondary-50 p-3 text-sm">
        <p className="flex items-center gap-2">
          {row.marketCountry && <MarketplaceFlag marketplace={row.marketCountry} />}
          <span className="font-semibold">{row.channelLabel}</span> · order {row.orderId}
        </p>
        <p className="mt-1 text-text-muted">
          Current SKU <span className="font-mono text-text-primary">{line.sku}</span>
        </p>
      </div>
      <FormField label="Reason" htmlFor="sku-change-reason" required error={errors.reason?.message} hint={`${length}/${REASON_MAX}`}>
        <textarea id="sku-change-reason" rows={3} maxLength={REASON_MAX} className={fieldClass(errors.reason?.message)} {...register('reason')} />
      </FormField>
      <FormField label="Attachments" error={errors.files?.message as string | undefined}>
        <Controller control={control} name="files" render={({ field }) => <FileDropzone multiple files={field.value} onChange={field.onChange} title="Upload supporting files" hint="Optional · screenshots, emails, photos (up to 5)" />} />
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Sending…' : 'Send request'}
        </Button>
      </div>
    </form>
  )
}
