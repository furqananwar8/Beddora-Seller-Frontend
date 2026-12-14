'use client'

import { countryLabel } from '../shared/countryLabel'
import React, { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/design-system/buttons'
import { toProperName } from '@/utils/format'
import { Modal } from '@/design-system/modals'
import { MentionTextarea } from '@/components/mention-textarea/MentionTextarea'
import { MentionText, useMentionInput } from '@/components/mention-textarea/mentions'
import { Spinner } from '@/design-system/loaders'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { PaymentRequestDetail, useGetPaymentRequestQuery } from '@/services/api/finance.api'
import { financeErrorMessage } from '../shared/useFinanceFeedback'
import { formatCurrencyAmount, formatDay, formatRequestNo, percentOfPoText, requestReference } from '../shared/format'
import { REQUEST_STATUS_META } from '../shared/statusMeta'
import { ApprovalStepper } from '@/components/approval-stepper/ApprovalStepper'
import { ApprovalTimeline } from './ApprovalTimeline'
import { DocumentChips } from '../shared/DocumentChips'
import { SourceDocuments } from '../shared/SourceDocuments'
import { PURCHASE_INVOICES_URL } from '@/features/procurement/shared/poMeta'
import { CONTAINER_ROUTES } from '@/features/procurement/containers/routes'
import { ChangeExpenseDialog } from './ChangeExpenseDialog'
import { RejectDialog } from './RejectDialog'
import { PoPaymentHistory } from './PoPaymentHistory'
import { useRequestActions } from './useRequestActions'

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[110px_1fr] gap-3 py-1.5 text-sm sm:grid-cols-[130px_1fr]">
    <dt className="text-text-muted">{label}</dt>
    <dd className="min-w-0 break-words font-medium text-text-primary">{children}</dd>
  </div>
)

const PAYMENT_STATUS = {
  PAYMENT_PENDING: 'Awaiting payment',
  PARTIALLY_PAID: 'Partially paid',
  POP_UPLOADED: 'Fully covered, awaiting confirmation',
  PAID: 'Closed',
  AMOUNT_SETTLED: 'Settled with a balance outstanding',
  CANCELLED: 'Cancelled',
} as const

const NewTabLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <Link href={href} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">
    {children} ↗
  </Link>
)

const Summary: React.FC<{ detail: PaymentRequestDetail }> = ({ detail }) => (
  <dl className="divide-y divide-border/50">
    <Row label="Partner">
      {toProperName(detail.partner.name)} <span className="font-normal text-text-muted">({detail.partner.type === 'VENDOR' ? 'Vendor' : 'Supplier'})</span>
    </Row>
    <Row label={detail.referenceType === 'PURCHASE_ORDER' ? 'Purchase order' : detail.referenceType === 'SAMPLE' ? 'Samples of' : 'Invoice'}>
      {detail.referenceType === 'PURCHASE_ORDER' && detail.linkedPurchaseOrder ? (
        <NewTabLink href={`/dashboard/procurement/purchase-orders/${detail.linkedPurchaseOrder.id}`}>{requestReference(detail)}</NewTabLink>
      ) : (
        requestReference(detail)
      )}{' '}
      · {formatDay(detail.invoiceDate)}
    </Row>
    {detail.linkedPurchaseOrder && detail.referenceType !== 'PURCHASE_ORDER' && (
      <Row label="Purchase order">
        <NewTabLink href={`/dashboard/procurement/purchase-orders/${detail.linkedPurchaseOrder.id}`}>{detail.linkedPurchaseOrder.poNo}</NewTabLink>
      </Row>
    )}
    {detail.purchaseInvoiceId && (
      <Row label="Purchase invoice">
        <NewTabLink href={`${PURCHASE_INVOICES_URL}?open=${detail.purchaseInvoiceId}`}>{detail.invoiceNo ?? `Invoice #${detail.purchaseInvoiceId}`}</NewTabLink>
      </Row>
    )}
    {detail.referenceType === 'SHIPMENT' && <Row label="Shipments">{detail.shipments.map((shipment) => shipment.reference).join(', ') || '-'}</Row>}
    {detail.referenceType === 'SAMPLE' && (
      <Row label="Samples">{detail.samples.map((sample) => `${sample.product.sku ?? sample.product.name} × ${sample.units}`).join(', ') || '-'}</Row>
    )}
    {detail.referenceType !== 'PURCHASE_ORDER' && <Row label="Container #">
        {detail.linkedContainer ? <NewTabLink href={CONTAINER_ROUTES.detail(detail.linkedContainer.id)}>{detail.containerNo}</NewTabLink> : detail.containerNo || '-'}
      </Row>}
    <Row label="Destination">{detail.marketplace ? countryLabel(detail.marketplace.code) || detail.marketplace.name : '-'}</Row>
    {detail.lines.length > 1 ? (
      detail.lines.map((line, index) => (
        <Row key={line.id} label={`Expense ${index + 1}`}>
          {line.costCenter?.name ?? '-'} · {formatCurrencyAmount(detail.currency, line.amount)}
          {line.gstRate != null && <span className="font-normal text-text-muted"> · GST {line.gstRate}%</span>}
          {line.percentOfPo != null && <span className="font-normal text-text-muted"> · {percentOfPoText(line.percentOfPo)}</span>}
          {line.note && <span className="block font-normal text-text-muted"><MentionText text={line.note} /></span>}
        </Row>
      ))
    ) : (
      <Row label="Expense">
        {detail.expenseType.name}
        {detail.lines[0]?.percentOfPo != null && <span className="font-normal text-text-muted"> · {percentOfPoText(detail.lines[0].percentOfPo)}</span>}
        {detail.lines[0]?.note && <span className="block font-normal text-text-muted"><MentionText text={detail.lines[0].note} /></span>}
      </Row>
    )}
    {detail.gstType !== 'NOT_APPLICABLE' && (
      <>
        <Row label="Amount before GST">{formatCurrencyAmount(detail.currency, detail.amount)}</Row>
        <Row label={detail.gstType === 'INCLUSIVE' ? 'GST (included)' : 'GST'}>{formatCurrencyAmount(detail.currency, detail.gstAmount)}</Row>
      </>
    )}
    <Row label="Total">
      <span className="text-base">{formatCurrencyAmount(detail.currency, detail.totalAmount)}</span>
    </Row>
    {detail.baseCurrency && detail.baseCurrency !== detail.currency && (
      <Row label={`In ${detail.baseCurrency}`}>
        {detail.baseAmount != null ? formatCurrencyAmount(detail.baseCurrency, detail.baseAmount) : '-'}
        {detail.fxRate != null && (
          <span className="block text-xs font-normal text-text-muted">
            Rate {detail.fxRate} {detail.currency}→{detail.baseCurrency}
            {detail.fxRateAsOf ? ` as of ${formatDay(detail.fxRateAsOf)}` : ''}
          </span>
        )}
      </Row>
    )}
    {detail.paymentDocument && (
      <>
        <Row label="Payment">
          {detail.paymentDocument.status === 'PAID' && detail.paymentDocument.balance > 0 ? 'Closed with a balance outstanding' : PAYMENT_STATUS[detail.paymentDocument.status]}
        </Row>
        <Row label="Paid">
          <span className="text-success-700">{formatCurrencyAmount(detail.currency, detail.paymentDocument.paidAmount)}</span>
        </Row>
        <Row label="Remaining">
          <span className={detail.paymentDocument.balance > 0 ? 'text-danger-600' : 'text-text-primary'}>
            {formatCurrencyAmount(detail.currency, detail.paymentDocument.balance)}
          </span>
        </Row>
      </>
    )}
    <Row label="Remarks">{detail.remarks ? <MentionText text={detail.remarks} /> : '-'}</Row>
    <Row label="Documents">
      <DocumentChips documents={detail.documents} />
    </Row>
    <Row label="PO / invoice documents">
      <SourceDocuments
        purchaseOrderId={detail.linkedPurchaseOrder?.id}
        purchaseInvoiceId={detail.purchaseInvoiceId ?? undefined}
        forPurchaseOrder={detail.referenceType === 'PURCHASE_ORDER'}
        excludeId={detail.id}
        emptyText="None"
      />
    </Row>
  </dl>
)

interface DetailBodyProps {
  detail: PaymentRequestDetail
  onClose: () => void
}

const DetailBody: React.FC<DetailBodyProps> = ({ detail, onClose }) => {
  const actions = useRequestActions()
  const note = useMentionInput()
  const [rejecting, setRejecting] = useState(false)
  const [rejectingApproved, setRejectingApproved] = useState(false)
  const [changingExpense, setChangingExpense] = useState(false)
  const meta = REQUEST_STATUS_META[detail.status]
  const { can } = detail
  const rejectedReason = detail.status === 'REJECTED' ? detail.decisionNote : null

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 pr-8">
        <h2 className="text-xl font-bold text-text-primary">{formatRequestNo(detail.id)}</h2>
        <StatusBadge label={meta.label} tone={meta.tone} />
      </div>

      {detail.status === 'REJECTED' && (
        <div className="mb-4 rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          <p className="font-semibold">Rejected{detail.decidedBy?.name ? ` by ${detail.decidedBy.name}` : ''}</p>
          {rejectedReason && (
            <p className="mt-1 break-words">
              <MentionText text={rejectedReason} />
            </p>
          )}
          <p className="mt-1 text-xs">Update your request and resubmit.</p>
        </div>
      )}

      {detail.approval && detail.approval.status !== 'CANCELLED' && (
        <div className="mb-4 rounded-xl border border-border px-4 pb-3">
          <ApprovalStepper approval={detail.approval} startedBy={detail.requestedBy.name ?? 'Someone'} startedAt={detail.submittedAt ?? detail.decidedAt ?? new Date().toISOString()} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-xl border border-border p-4">
          <h3 className="mb-2 text-sm font-semibold text-text-primary">Request summary</h3>
          <Summary detail={detail} />
          <div className="mt-4 flex flex-wrap gap-2">
            {can.edit && (
              <Link href={`/dashboard/finance/payment-request/new?edit=${detail.id}`} className="ds-button ds-button-outline ds-button-sm">
                Edit
              </Link>
            )}
            {can.submit && detail.status === 'REJECTED' && (
              <Button size="sm" isLoading={actions.busy} onClick={() => actions.resubmit(detail.id)}>
                Resubmit
              </Button>
            )}
            {can.withdraw && (
              <Button size="sm" variant="outline" className="text-danger-600" isLoading={actions.busy} onClick={() => actions.withdraw(detail.id)}>
                Convert to Draft
              </Button>
            )}
            {can.changeExpense && (
              <Button size="sm" variant="outline" onClick={() => setChangingExpense(true)}>
                Change expense
              </Button>
            )}
          </div>
          {detail.status === 'PENDING_APPROVAL' && !can.decide && (
            <p className="mt-3 text-xs text-text-muted">Once submitted the request is locked. Convert to Draft unlocks it so you can edit it and send it again.</p>
          )}
        </section>

        <section className="flex max-h-[360px] min-w-0 flex-col rounded-xl border border-border lg:max-h-[480px]">
          <h3 className="sticky top-0 z-10 rounded-t-xl border-b border-border bg-surface px-4 py-3 text-sm font-semibold text-text-primary">
            Approval progress
          </h3>
          <ApprovalTimeline events={detail.events} status={detail.status} />
        </section>
      </div>

      {detail.linkedPurchaseOrder && (
        <PoPaymentHistory
          purchaseOrder={detail.linkedPurchaseOrder}
          purchaseInvoice={detail.referenceType !== 'PURCHASE_ORDER' && detail.purchaseInvoiceId ? { id: detail.purchaseInvoiceId, invoiceRef: detail.invoiceNo ?? `Invoice #${detail.purchaseInvoiceId}` } : null}
          excludeId={detail.id}
        />
      )}

      {can.decide && (
        <section className="mt-4 rounded-xl border border-border p-4">
          <h3 className="mb-2 text-sm font-semibold text-text-primary">Your decision</h3>
          <MentionTextarea scope="payment-request" rows={2} className="rounded-lg" placeholder="Optional note for the requester. Type @ to mention someone." {...note.bind} />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="danger" disabled={actions.busy} onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button
              size="sm"
              isLoading={actions.busy}
              onClick={async () => {
                if (await actions.approve(detail.id, note.value, note.ids)) onClose()
              }}
            >
              Approve
            </Button>
          </div>
        </section>
      )}

      {can.rejectApproved && (
        <div className="mt-4 flex justify-end">
          <Button size="sm" variant="outline" className="text-danger-600" disabled={actions.busy} onClick={() => setRejectingApproved(true)}>
            Reject
          </Button>
        </div>
      )}

      <ChangeExpenseDialog detail={detail} open={changingExpense} onClose={() => setChangingExpense(false)} />
      <RejectDialog
        afterApproval
        requestId={rejectingApproved ? detail.id : null}
        submitting={actions.rejecting}
        onConfirm={async (id, reason, afterApproval, mentionIds) => {
          const done = await actions.reject(id, reason, afterApproval, mentionIds)
          if (done) onClose()
          return done
        }}
        onClose={() => setRejectingApproved(false)}
      />
      <RejectDialog
        requestId={rejecting ? detail.id : null}
        submitting={actions.rejecting}
        onConfirm={actions.reject}
        onClose={() => setRejecting(false)}
      />
    </div>
  )
}

interface RequestDetailModalProps {
  /** Request id from `?open=`; null keeps the modal closed. */
  requestId: number | null
  /** The screen it was opened from (`?returnTo=`), shown as a Back button; null when opened from this list. */
  backHref?: string | null
  onClose: () => void
}

export const RequestDetailModal: React.FC<RequestDetailModalProps> = ({ requestId, backHref, onClose }) => {
  const { data, isLoading, isError, error } = useGetPaymentRequestQuery(requestId ?? 0, { skip: requestId === null })

  return (
    <Modal isOpen={requestId !== null} onClose={onClose} size="xl">
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : isError || !data ? (
        <div className="py-12 text-center font-medium text-danger-600">{financeErrorMessage(error, 'Could not load this payment request.')}</div>
      ) : (
        <>
          {backHref && (
            <Link href={backHref} className="ds-button ds-button-outline ds-button-sm mb-3">
              Back
            </Link>
          )}
          <DetailBody detail={data} onClose={onClose} />
        </>
      )}
    </Modal>
  )
}
