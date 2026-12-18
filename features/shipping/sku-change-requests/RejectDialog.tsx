'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { fieldClass } from '@/components/form-field/FormField'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useDecideSkuChangeMutation, type SkuChangeRequest } from '@/services/api/skuChange.api'

const MAX = 200

/** Rejecting needs a reason: the requester reads it on the order. */
export const RejectDialog: React.FC<{ request: SkuChangeRequest | null; onClose: () => void }> = ({ request, onClose }) => (
  <Modal isOpen={!!request} onClose={onClose} title="Reject SKU change request" size="md">
    {request && <RejectForm key={request.id} request={request} onClose={onClose} />}
  </Modal>
)

const RejectForm: React.FC<{ request: SkuChangeRequest; onClose: () => void }> = ({ request, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [decide, { isLoading }] = useDecideSkuChangeMutation()
  const [note, setNote] = React.useState('')
  const [touched, setTouched] = React.useState(false)
  const tooShort = note.trim().length < 3

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (tooShort) return
    try {
      await decide({ id: request.id, outcome: 'reject', note: note.trim() }).unwrap()
      success('Request rejected. The requester has been told.')
      onClose()
    } catch (error) {
      failure(error, 'Could not reject the request')
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 text-sm">
      <p className="flex flex-wrap items-center gap-1.5 text-text-muted">
        <span className="font-semibold text-text-primary">{request.channel.toUpperCase()}</span>
        <MarketplaceFlag marketplace={request.market} />· order {request.orderId} · <span className="font-mono text-xs">{request.fromSku}</span> · asked by {request.requestedBy?.name ?? '—'}
      </p>
      <div>
        <label htmlFor="reject-note" className="ds-input-label">
          Reason for rejection <span className="text-danger-600">*</span>
        </label>
        <textarea id="reject-note" rows={3} maxLength={MAX} autoFocus value={note} onChange={(event) => setNote(event.target.value)} className={fieldClass(touched && tooShort ? 'error' : undefined)} />
        <p className="mt-1 flex justify-between text-xs text-text-muted">
          <span className={touched && tooShort ? 'text-danger-600' : undefined}>{touched && tooShort ? 'Give the reason (at least 3 characters).' : `${request.requestedBy?.name ?? 'The requester'} will see this on the order.`}</span>
          <span>
            {note.length} / {MAX}
          </span>
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" disabled={isLoading}>
          {isLoading ? 'Rejecting…' : 'Reject request'}
        </Button>
      </div>
    </form>
  )
}
