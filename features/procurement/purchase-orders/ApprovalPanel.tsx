'use client'

import React, { useState } from 'react'
import { ApprovalStepper } from '@/components/approval-stepper/ApprovalStepper'
import { fieldClass } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import type { PurchaseOrderDetail } from '@/services/api/procurement.api'
import { formatCalendarDay } from '@/utils/format'

interface ApprovalPanelProps {
  po: PurchaseOrderDetail
  busy: 'approve' | 'reject' | null
  /** Approving needs the approver's remarks, at every step of the chain. */
  onApprove: (remarks: string) => void
  onReject: (reason: string) => void
}

/** Shown while pending approval: approvers decide here, everyone else sees that it is waiting. */
export const ApprovalPanel: React.FC<ApprovalPanelProps> = ({ po, busy, onApprove, onReject }) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const reject = () => {
    if (reason.trim().length < 3) return setError('Remarks are required to reject')
    setError(null)
    onReject(reason.trim())
  }

  const approve = () => {
    if (reason.trim().length < 3) return setError('Remarks are required to approve')
    setError(null)
    onApprove(reason.trim())
  }

  return (
    <section aria-labelledby="approval-title" className="rounded-lg border border-warning-200 bg-warning-50/70 p-4 sm:p-5">
      {po.rejectionReason && (
        <p role="alert" className="mb-3 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
          <strong>Rejected by {po.decidedBy?.name ?? 'an approver'}:</strong> “{po.rejectionReason}”. Update the PO and save to send it for approval again.
        </p>
      )}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <h2 id="approval-title" className="font-semibold text-text-primary">
            {po.can.decide ? 'Awaiting admin approval' : 'Awaiting approval'}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Submitted {formatCalendarDay(po.createdAt)} by {po.createdBy.name ?? 'someone'}. Once approved, every field on this PO is locked permanently.
          </p>
          {po.can.decide && (
            <div className="mt-3">
              <label htmlFor="reject-reason" className="ds-input-label">
                Remarks (required to approve or reject)
              </label>
              <input
                id="reject-reason"
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Rates checked against the supplier quote"
                className={fieldClass(error ?? undefined)}
              />
              {error && <p className="mt-1 text-xs text-danger-600">{error}</p>}
            </div>
          )}
        </div>
        {po.can.decide && (
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:w-48 lg:flex-col">
            <Button type="button" onClick={approve} isLoading={busy === 'approve'} disabled={busy !== null}>
              Approve &amp; lock
            </Button>
            <Button type="button" variant="outline" className="text-danger-600" onClick={reject} isLoading={busy === 'reject'} disabled={busy !== null}>
              Reject
            </Button>
            <p className="text-center text-xs text-text-muted">{po.approval ? 'It is your turn' : 'Admin only'}</p>
          </div>
        )}
      </div>
      {po.approval && po.approval.status !== 'CANCELLED' && <ApprovalStepper approval={po.approval} startedBy={po.createdBy.name ?? 'Someone'} startedAt={po.createdAt} />}
      <ApprovalRemarks approval={po.approval} />
    </section>
  )
}

/** What each approver wrote when they approved (or rejected) the PO, step by step: shown while pending and after approval. */
export const ApprovalRemarks: React.FC<{ approval: PurchaseOrderDetail['approval'] }> = ({ approval }) => {
  const remarks = (approval?.steps ?? []).flatMap((step) =>
    step.people.filter((person) => person.note && (person.status === 'APPROVED' || person.status === 'REJECTED')).map((person) => ({ ...person, step: step.position }))
  )
  if (remarks.length === 0) return null
  return (
    <div className="mt-4 rounded-md border border-border bg-surface px-3 py-2.5" aria-label="Approval remarks">
      <h3 className="text-sm font-semibold text-text-primary">Approval remarks</h3>
      <ul className="mt-1.5 space-y-1.5">
        {remarks.map((person) => (
          <li key={`${person.step}-${person.userId}`} className="text-sm text-text-secondary">
            <strong className="font-medium text-text-primary">{person.name}</strong> <span className="text-text-muted">· step {person.step} · {person.status === 'APPROVED' ? 'approved' : 'rejected'}{person.decidedAt ? ` ${formatCalendarDay(person.decidedAt)}` : ''}</span>
            <p className="mt-0.5">“{person.note}”</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
