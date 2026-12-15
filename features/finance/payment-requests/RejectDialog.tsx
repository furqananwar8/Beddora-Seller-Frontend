'use client'

import React from 'react'
import { ReasonDialog } from '@/components/reason-dialog/ReasonDialog'

interface RejectDialogProps {
  /** Request being rejected; null keeps the dialog closed. */
  requestId: number | null
  submitting: boolean
  /** True when the request was already approved: the wording says what that means. */
  afterApproval?: boolean
  onConfirm: (id: number, reason: string, afterApproval?: boolean, mentionIds?: number[]) => Promise<boolean>
  onClose: () => void
}

export const RejectDialog: React.FC<RejectDialogProps> = ({ requestId, submitting, afterApproval, onConfirm, onClose }) => (
  <ReasonDialog
    isOpen={requestId !== null}
    title={`Reject ${afterApproval ? 'approved ' : ''}Payment#${requestId}?`}
    description={afterApproval ? "It was already approved, so this is only possible while nothing is paid on it. Its payment is withdrawn from Payment process, and the requester is notified with your reason and can update it and send it for approval again." : "The requester will be notified with your reason."}
    confirmLabel="Reject request"
    submitting={submitting}
    mentionScope="payment-request"
    onConfirm={(reason, mentionIds) => onConfirm(requestId!, reason, afterApproval, mentionIds)}
    onClose={onClose}
  />
)
