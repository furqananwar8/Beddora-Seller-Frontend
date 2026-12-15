'use client'

import React, { useEffect, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField } from '@/components/form-field/FormField'
import { MentionTextarea } from '@/components/mention-textarea/MentionTextarea'
import { Button } from '@/design-system/buttons'
import { Textarea } from '@/design-system/inputs'
import { Modal } from '@/design-system/modals'
import type { MentionScope } from '@/services/api/mentions.api'

interface ReasonDialogProps {
  isOpen: boolean
  title: string
  description?: string
  confirmLabel: string
  /** What the text is called: "Reason" for a rejection, "Remarks" for an approval. */
  fieldLabel?: string
  /** Danger (red) for a rejecting action; primary for an approving one. */
  tone?: 'danger' | 'primary'
  placeholder?: string
  /** Shortest acceptable reason; the server enforces its own minimum too. */
  minLength?: number
  maxLength?: number
  submitting: boolean
  /** Typing `@` in the text offers people to mention (those who can open this screen's records); their ids come back with the reason. */
  mentionScope?: MentionScope
  /** Resolves true when the action went through, which closes the dialog. */
  onConfirm: (reason: string, mentionIds?: number[]) => Promise<boolean>
  onClose: () => void
}

/** Asks for a required reason before a rejecting action (payment request, purchase order, ...). */
export const ReasonDialog: React.FC<ReasonDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  fieldLabel = 'Reason',
  tone = 'danger',
  placeholder = 'What needs to change?',
  minLength = 1,
  maxLength = 500,
  submitting,
  mentionScope,
  onConfirm,
  onClose,
}) => {
  const schema = z.object({
    reason: z
      .string()
      .trim()
      .min(minLength, `${fieldLabel === 'Reason' ? 'A reason' : fieldLabel} is required`)
      .max(maxLength, `Keep it under ${maxLength} characters`),
  })
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ reason: string }>({ resolver: zodResolver(schema), defaultValues: { reason: '' } })

  const mentionIds = useRef<number[]>([])

  useEffect(() => {
    if (isOpen) {
      reset({ reason: '' })
      mentionIds.current = []
    }
  }, [isOpen, reset])

  if (!isOpen) return null

  const submit = handleSubmit(async ({ reason }) => {
    if (await onConfirm(reason.trim(), mentionScope ? mentionIds.current : undefined)) onClose()
  })

  return (
    <Modal isOpen onClose={submitting ? () => undefined : onClose} size="sm" closeOnEscape={!submitting}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
          {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
        </div>
        <FormField label={fieldLabel} htmlFor="reason-dialog-reason" required error={errors.reason?.message}>
          {mentionScope ? (
            <Controller
              control={control}
              name="reason"
              render={({ field }) => (
                <MentionTextarea
                  scope={mentionScope}
                  id="reason-dialog-reason"
                  rows={3}
                  maxLength={maxLength}
                  className="rounded-lg"
                  autoFocus
                  placeholder={`${placeholder} Type @ to mention someone.`}
                  ref={field.ref}
                  value={field.value}
                  onChange={(text, ids) => {
                    mentionIds.current = ids
                    field.onChange(text)
                  }}
                />
              )}
            />
          ) : (
            <Textarea id="reason-dialog-reason" rows={3} maxLength={maxLength} className="rounded-lg" autoFocus placeholder={placeholder} {...register('reason')} />
          )}
        </FormField>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} size="sm" isLoading={submitting}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
