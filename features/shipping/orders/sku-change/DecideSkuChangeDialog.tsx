'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { fieldClass } from '@/components/form-field/FormField'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { downloadApiFile } from '@/utils/downloadFile'
import { skuChangeFileUrl, useDecideSkuChangeMutation, type SkuChangeRequest } from '@/services/api/skuChange.api'

/** What the approver sees before deciding: who asked, why, the files, and an optional note back. */
export const DecideSkuChangeDialog: React.FC<{ request: SkuChangeRequest | null; onClose: () => void }> = ({ request, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [decide, { isLoading }] = useDecideSkuChangeMutation()
  const [note, setNote] = React.useState('')
  const run = async (outcome: 'approve' | 'reject') => {
    if (!request) return
    try {
      await decide({ id: request.id, outcome, note: note.trim() }).unwrap()
      success(outcome === 'approve' ? 'SKU change approved.' : 'SKU change rejected.')
      setNote('')
      onClose()
    } catch (error) {
      failure(error, 'Could not save your decision')
    }
  }
  return (
    <Modal isOpen={!!request} onClose={onClose} title="Approve SKU change request" size="md">
      {request && (
        <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
            <dt className="text-text-muted">Order</dt>
            <dd>{request.orderId}</dd>
            <dt className="text-text-muted">Current SKU</dt>
            <dd className="font-mono">{request.fromSku}</dd>
            <dt className="text-text-muted">Requested by</dt>
            <dd>{request.requestedBy?.name ?? '—'}</dd>
            <dt className="text-text-muted">Reason</dt>
            <dd className="break-words">{request.reason}</dd>
            <dt className="text-text-muted">Attachments</dt>
            <dd>
              {request.files.length === 0 && '—'}
              {request.files.map((file) => (
                <button key={file.id} type="button" disabled={file.status !== 'READY'} className="block text-blue-600 hover:underline disabled:text-text-muted disabled:no-underline" onClick={() => void downloadApiFile(skuChangeFileUrl(file.id), file.originalName).catch((error) => failure(error, 'Could not open the file'))}>
                  {file.originalName}
                  {file.status === 'UPLOADING' ? ' (still uploading)' : file.status === 'FAILED' ? ' (upload failed)' : ''}
                </button>
              ))}
            </dd>
          </dl>
          <textarea aria-label="Note" rows={2} maxLength={200} placeholder="Note (optional)" value={note} onChange={(event) => setNote(event.target.value)} className={fieldClass()} />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              Close
            </Button>
            <Button variant="danger" onClick={() => void run('reject')} disabled={isLoading}>
              Reject
            </Button>
            <Button onClick={() => void run('approve')} disabled={isLoading}>
              Approve
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
