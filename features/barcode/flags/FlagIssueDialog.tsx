'use client'

import React, { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { fieldClass, FormField } from '@/components/form-field/FormField'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import type { ScanScenario } from '@/services/api/barcode.api'
import { useCreateScanFlagMutation, type ScanFlagType } from '@/services/api/scanFlags.api'
import { FLAG_TYPES, FLAG_TYPE_LABEL, MAX_FILES, MAX_FILE_MB, flagCode } from './flagMeta'
import { UploadList } from './UploadList'
import { useFlagUploads } from './useFlagUploads'

/** What the flag is about: a running session (the record comes from it) or a record named from the Scan items dialog. */
export interface FlagTarget {
  sessionId?: number
  scenario?: ScanScenario
  sourceId?: string
  sourceRef: string
  sku?: string
  code?: string
}

const schema = z.object({
  type: z.enum(FLAG_TYPES as [ScanFlagType, ...ScanFlagType[]]),
  note: z.string().trim().min(1, 'Say what is wrong').max(1000, 'The note is too long'),
})
type Values = z.infer<typeof schema>

/**
 * Flag a problem found while scanning. Where it was found is filled in and fixed; the person picks what is wrong, writes it down and
 * can attach photos or documents (also later, from the flag). The flag is saved first, so the notification goes out at once; the files
 * then travel one by one with a bar each. Scanning is never blocked: closing returns to where the person was.
 */
export const FlagIssueDialog: React.FC<{ target: FlagTarget; onClose: () => void }> = ({ target, onClose }) => {
  const { success, failure, error } = useApiFeedback()
  const [create, { isLoading }] = useCreateScanFlagMutation()
  const [files, setFiles] = useState<File[]>([])
  const [fileError, setFileError] = useState<string>()
  const [savedId, setSavedId] = useState<number | null>(null)
  const { uploads, upload, retry, dismiss, busy } = useFlagUploads()
  const { control, register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { type: target.sku ? 'UPC_MISSING' : 'UPC_WRONG', note: '' } })

  const submit = handleSubmit(async (values) => {
    try {
      const flag = await create({ ...values, sessionId: target.sessionId, scenario: target.scenario, sourceId: target.sourceId, sourceRef: target.sourceRef, sku: target.sku, code: target.code }).unwrap()
      setSavedId(flag.id)
      if (files.length === 0) {
        success(`${flagCode(flag.id)} flagged. The team has been notified.`)
        return onClose()
      }
      const chosen = files
      setFiles([])
      await upload(flag.id, chosen)
    } catch (e) {
      failure(e, 'Could not flag the issue')
    }
  })

  const failed = uploads.filter((item) => item.state === 'failed').length
  const finished = savedId !== null && !busy
  const addFiles = (next: File[]) => {
    if (next.length > MAX_FILES) return setFileError(`Up to ${MAX_FILES} files`)
    setFileError(undefined)
    setFiles(next)
  }

  return (
    <Modal isOpen onClose={busy ? () => error('Wait for the files to finish uploading, or remove them.') : onClose} title={savedId ? `${flagCode(savedId)} flagged` : 'Flag a scan issue'} size="md">
      <div className="mb-3 divide-y divide-border rounded-lg border border-border text-sm">
        {[
          ['Record', target.sourceRef],
          ...(target.sessionId ? [['Session', `Session #${target.sessionId}`]] : []),
          ['SKU', target.sku ?? '-'],
          ['Scanned code', target.code ?? '-'],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-3 py-1.5">
            <span className="text-text-muted">{label}</span>
            <span className="font-mono text-xs font-semibold text-text-primary">{value}</span>
          </div>
        ))}
      </div>

      {savedId === null ? (
        <form onSubmit={submit} className="space-y-4">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-text-primary">What is wrong? *</legend>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What is wrong">
                  {FLAG_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={field.value === type}
                      onClick={() => field.onChange(type)}
                      className={`rounded-lg border px-3 py-1.5 text-xs ${field.value === type ? 'border-text-primary font-bold ring-1 ring-text-primary' : 'border-border text-text-secondary hover:bg-secondary-50'}`}
                    >
                      {FLAG_TYPE_LABEL[type]}
                    </button>
                  ))}
                </div>
              )}
            />
          </fieldset>
          <FormField label="Notes *" htmlFor="flag-note" error={formState.errors.note?.message}>
            <textarea id="flag-note" rows={4} maxLength={1000} placeholder="What did you find? e.g. no barcode on the carton, only a handwritten SKU" className={fieldClass(formState.errors.note?.message)} {...register('note')} />
          </FormField>
          <div>
            <div className="mb-1.5 text-sm font-medium text-text-primary">
              Attachments <span className="font-normal text-text-muted">(optional · up to {MAX_FILES} files, {MAX_FILE_MB} MB each. You can add more later from the flag)</span>
            </div>
            <FileDropzone multiple files={files} onChange={addFiles} error={fileError} maxSizeMB={MAX_FILE_MB} disabled={isLoading} />
          </div>
          <p className="rounded-lg border border-border bg-secondary-50 p-2.5 text-xs text-text-secondary">The people set up for &quot;Scan issue flagged&quot; are told right away, and reminded until someone marks it resolved.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Flagging…' : '⚑ Flag issue'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-text-secondary">The flag is saved and the team has been told. {busy ? 'Your files are uploading.' : failed ? 'Some files did not upload.' : 'Your files are uploaded.'}</p>
          <UploadList uploads={uploads} onRetry={retry} onDismiss={dismiss} />
          <div className="flex justify-end">
            <Button onClick={onClose} disabled={busy}>
              {finished ? 'Done' : 'Uploading…'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
