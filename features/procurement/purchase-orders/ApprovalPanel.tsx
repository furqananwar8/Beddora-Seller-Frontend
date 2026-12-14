'use client'

import React, { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'
import { ApprovalStepper } from '@/components/approval-stepper/ApprovalStepper'
import { MentionTextarea } from '@/components/mention-textarea/MentionTextarea'
import { MentionText, useMentionInput } from '@/components/mention-textarea/mentions'
import { Button } from '@/design-system/buttons'
import type { PoEvent, PurchaseOrderDetail } from '@/services/api/procurement.api'
import { formatCalendarDay } from '@/utils/format'

interface ApprovalPanelProps {
  po: PurchaseOrderDetail
  busy: 'approve' | 'reject' | null
  /** Approving needs the approver's remarks, at every step of the chain. */
  onApprove: (remarks: string, mentions: number[]) => void
  onReject: (reason: string, mentions: number[]) => void
}

/** Shown while pending approval: approvers decide here, everyone else sees that it is waiting. */
export const ApprovalPanel: React.FC<ApprovalPanelProps> = ({ po, busy, onApprove, onReject }) => {
  const remarks = useMentionInput()
  const [error, setError] = useState<string | null>(null)

  const reject = () => {
    if (remarks.value.trim().length < 3) return setError('Remarks are required to reject')
    setError(null)
    onReject(remarks.value.trim(), remarks.ids)
  }

  const approve = () => {
    if (remarks.value.trim().length < 3) return setError('Remarks are required to approve')
    setError(null)
    onApprove(remarks.value.trim(), remarks.ids)
  }

  return (
    <section aria-labelledby="approval-title" className="rounded-lg border border-warning-200 bg-warning-50/70 p-4 sm:p-5">
      {po.rejectionReason && (
        <p role="alert" className="mb-3 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
          <strong>Rejected by {po.decidedBy?.name ?? 'an approver'}:</strong> “<MentionText text={po.rejectionReason} />”. Update the PO and save to send it for approval again.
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
              <MentionTextarea
                scope="purchase-order"
                id="reject-reason"
                rows={2}
                maxLength={500}
                placeholder="e.g. Rates checked against the supplier quote. Type @ to mention someone."
                error={error ?? undefined}
                {...remarks.bind}
              />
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

const AVATAR_GRADIENTS = [
  'from-indigo-400 to-purple-400',
  'from-pink-400 to-orange-400',
  'from-emerald-400 to-cyan-400',
  'from-sky-400 to-blue-500',
  'from-amber-400 to-rose-400',
]

/** Same person, same colour on every PO: picked from a hash of the user id. */
const GradientAvatar: React.FC<{ seed: string | number; className?: string }> = ({ seed, className }) => {
  const hash = [...String(seed)].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return <span aria-hidden className={cn('ds-circle inline-block h-7 w-7 shrink-0 bg-gradient-to-br', AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length], className)} />
}

const remarksOf = (approval: PurchaseOrderDetail['approval']) => {
  const people = (approval?.steps ?? []).flatMap((step) => step.people.map((person) => ({ ...person, step: step.position })))
  return { people, remarks: people.filter((person) => person.note && (person.status === 'APPROVED' || person.status === 'REJECTED')) }
}

/** What each approver wrote when they approved (or rejected) the PO, step by step: shown while pending, after approval and after a rejection. Collapsible, open by default. */
export const ApprovalRemarks: React.FC<{ approval: PurchaseOrderDetail['approval'] }> = ({ approval }) => {
  const [open, setOpen] = useState(true)
  const { people, remarks } = remarksOf(approval)
  if (remarks.length === 0) return null
  const approved = people.filter((person) => person.status === 'APPROVED').length
  const rejected = remarks.some((person) => person.status === 'REJECTED')
  const latest = remarks[remarks.length - 1]
  return (
    <div className="mt-4 rounded-lg border border-border bg-surface" aria-label="Approval remarks">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex shrink-0">
          {remarks.map((person) => (
            <GradientAvatar key={`${person.step}-${person.userId}`} seed={person.userId} className="-ml-2 border-2 border-surface first:ml-0" />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            {rejected ? 'Rejected' : `Approved by ${approved} of ${people.length}`}
            {!rejected && approved === people.length && <span className="rounded bg-success-50 px-1.5 text-[10px] font-semibold text-success-700">Fully approved</span>}
          </span>
          <span className="block truncate text-sm text-text-muted">Latest · {latest.name}: “<MentionText text={latest.note} />”</span>
          <span className="mt-1 flex gap-1" aria-hidden>
            {people.map((person) => (
              <i key={`${person.step}-${person.userId}`} className={cn('h-1 w-7', person.status === 'APPROVED' ? 'bg-success-600' : person.status === 'REJECTED' ? 'bg-danger-500' : 'bg-border')} />
            ))}
          </span>
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <ul className="divide-y divide-dashed divide-border border-t border-border px-4">
          {remarks.map((person) => (
            <li key={`${person.step}-${person.userId}`} className="grid grid-cols-[1.75rem_8rem_1fr] gap-x-3 py-2.5 text-sm">
              <GradientAvatar seed={person.userId} />
              <div>
                <div className="font-medium text-text-primary">{person.name}</div>
                <div className="text-xs text-text-muted">
                  Step {person.step}{person.decidedAt ? ` · ${formatCalendarDay(person.decidedAt)}` : ''}
                </div>
              </div>
              <p className={cn('text-text-secondary', person.status === 'REJECTED' && 'text-danger-700')}>
                <MentionText text={person.note} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Every rejection of the PO, oldest first, with the submission it ended: the approval chain only holds the latest submission, the timeline keeps them all. */
export const rejectionsOf = (events: PoEvent[]) => {
  let submissions = 0
  return events.flatMap((event) => {
    if (event.type === 'SUBMITTED' || event.type === 'RESUBMITTED') submissions += 1
    return event.type === 'REJECTED' && typeof event.payload?.reason === 'string' ? [{ id: event.id, by: event.actor, at: event.createdAt, reason: event.payload.reason, submission: submissions }] : []
  })
}

/** All the times this PO was sent back, one by one, in the same card as {@link ApprovalRemarks}. */
export const RejectionHistory: React.FC<{ rejections: ReturnType<typeof rejectionsOf> }> = ({ rejections }) => {
  const [open, setOpen] = useState(true)
  if (rejections.length === 0) return null
  const latest = rejections[rejections.length - 1]
  return (
    <div className="mt-4 rounded-lg border border-border bg-surface" aria-label="Rejections">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="flex shrink-0">
          {rejections.map((rejection) => (
            <GradientAvatar key={rejection.id} seed={rejection.by?.id ?? 0} className="-ml-2 border-2 border-surface first:ml-0" />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-text-primary">{rejections.length === 1 ? 'Rejected' : `Rejected ${rejections.length} times`}</span>
          <span className="block truncate text-sm text-text-muted">Latest · {latest.by?.name ?? 'An approver'}: “<MentionText text={latest.reason} />”</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <ul className="divide-y divide-dashed divide-border border-t border-border px-4">
          {rejections.map((rejection) => (
            <li key={rejection.id} className="grid grid-cols-[1.75rem_8rem_1fr] gap-x-3 py-2.5 text-sm">
              <GradientAvatar seed={rejection.by?.id ?? 0} />
              <div>
                <div className="font-medium text-text-primary">{rejection.by?.name ?? 'An approver'}</div>
                <div className="text-xs text-text-muted">
                  Submission {rejection.submission} · {formatCalendarDay(rejection.at)}
                </div>
              </div>
              <p className="text-danger-700">
                <MentionText text={rejection.reason} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
