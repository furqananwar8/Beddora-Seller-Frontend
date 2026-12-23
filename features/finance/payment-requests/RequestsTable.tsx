'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ColumnResizeHandle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { BrandCell } from '@/features/procurement/shared/platformMeta'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import type { PaymentRequestListItem } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'
import { RemarksCell } from '../shared/RemarksCell'
import { toProperName } from '@/utils/format'
import { formatBatchNo, formatDay, formatMoney, requestReference } from '../shared/format'
import { PAYMENT_STATE_META, paymentStateOf } from '../shared/paymentState'
import { REQUEST_STATUS_META } from '../shared/statusMeta'
import { RequestPreview } from './RequestPreview'

const HEAD = 'text-center align-middle'
const CELL = 'text-center align-middle'
const COLS = 15
/** Payment #, partner and amount stay put while the rest scrolls sideways. */
const FROZEN_WIDTHS = [110, 200, 120]
const Paperclip = () => (
  <svg className="ml-1 inline h-3.5 w-3.5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-label="Has documents">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12.79V7a5 5 0 00-10 0v9a3 3 0 006 0V8" />
  </svg>
)

interface RequestsTableProps {
  rows: PaymentRequestListItem[]
  isLoading: boolean
  isError: boolean
  canDecide: boolean
  busyId: number | null
  /** A request a link pointed at: its row is marked and scrolled into view. */
  highlightId?: number | null
  onOpen: (id: number) => void
  onEdit: (id: number) => void
  onApprove: (id: number) => void
  onReject: (id: number) => void
  /** Drafts and rejected requests only; shown when the viewer can edit the row. */
  onDelete: (id: number) => void
}

export const RequestsTable: React.FC<RequestsTableProps> = ({ rows, isLoading, isError, canDecide, busyId, highlightId, onOpen, onEdit, onApprove, onReject, onDelete }) => {
  const { frozen, resize: frozenBlock } = useFrozenColumns(FROZEN_WIDTHS, 'payment-requests-frozen-width')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const shown = rows.some((row) => row.id === highlightId)
  useEffect(() => {
    if (shown) document.querySelector('[data-highlighted-request]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [shown])

  const message = (text: string, danger?: boolean) => (
    <TableRow>
      <TableCell colSpan={COLS}>
        <div className={cn('py-12 text-center', danger ? 'font-medium text-danger-600' : 'text-text-muted')}>{text}</div>
      </TableCell>
    </TableRow>
  )

  return (
    <Table className="min-w-full" wrapperClassName="overflow-visible">
      <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
        <TableRow>
          <TableHead {...frozen.head(0)} className={cn(HEAD, frozen.head(0).className)}>
            Payment #
          </TableHead>
          <TableHead {...frozen.head(1)} className={cn(HEAD, 'text-left', frozen.head(1).className)}>
            Supplier / Partner name
          </TableHead>
          <TableHead {...frozen.head(2)} className={cn(HEAD, frozen.head(2).className)}>
            Amount
            <ColumnResizeHandle resize={frozenBlock} column="frozen columns" prominent />
          </TableHead>
          <TableHead className={HEAD}>Remaining</TableHead>
          <TableHead className={HEAD}>Curr.</TableHead>
          <TableHead className={HEAD}>Invoice / PO</TableHead>
          <TableHead className={HEAD}>Brand</TableHead>
          <TableHead className={HEAD}>Container no</TableHead>
          <TableHead className={HEAD}>Container ETA</TableHead>
          <TableHead className={HEAD}>Batch</TableHead>
          <TableHead className={HEAD}>Date</TableHead>
          <TableHead className={cn(HEAD, 'min-w-[180px]')}>Remarks</TableHead>
          <TableHead className={HEAD}>Status</TableHead>
          <TableHead className={cn(HEAD, 'min-w-[130px]')}>Payment status</TableHead>
          <TableHead className={HEAD}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          <TableRow>
            <TableCell colSpan={COLS}>
              <div className="flex justify-center py-12">
                <Spinner />
              </div>
            </TableCell>
          </TableRow>
        ) : isError ? (
          message('Could not load payment requests.', true)
        ) : rows.length === 0 ? (
          message('No payment requests found.')
        ) : (
          rows.map((row) => {
            const meta = REQUEST_STATUS_META[row.status]
            const payment = PAYMENT_STATE_META[paymentStateOf(row.payment?.paidAmount, row.amount, row.payment?.status)]
            const expanded = expandedId === row.id
            const decidable = canDecide && row.status === 'PENDING_APPROVAL'
            const busy = busyId === row.id
            return (
              <React.Fragment key={row.id}>
                <TableRow
                  data-highlighted-request={row.id === highlightId || undefined}
                  className={cn('group/row cursor-pointer', row.id === highlightId && 'bg-warning-50 outline outline-2 -outline-offset-2 outline-warning-400 [&>td]:bg-warning-50')}
                  onClick={() => setExpandedId(expanded ? null : row.id)}
                  aria-expanded={expanded}
                >
                  <TableCell {...frozen.cell(0)} className={cn(CELL, frozen.cell(0).className)}>
                    <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      className="font-medium text-primary-600 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation()
                        onOpen(row.id)
                      }}
                    >
                      Payment#{row.id}
                    </button>
                    <CopyButton value={`Payment#${row.id}`} label="Request no" />
                    </span>
                  </TableCell>
                  <TableCell {...frozen.cell(1)} className={cn(CELL, 'text-left font-medium text-text-primary', frozen.cell(1).className)}>
                    <span className="inline-flex items-center gap-1">
                      {toProperName(row.partner.name)}
                      <CopyButton value={toProperName(row.partner.name)} label="Partner" />
                    </span>
                  </TableCell>
                  <TableCell {...frozen.cell(2)} className={cn(CELL, frozen.cell(2).className)}>
                    <span title={row.gstType === 'NOT_APPLICABLE' ? undefined : `Before GST ${formatMoney(row.amount)} · GST ${formatMoney(row.gstAmount)}`}>{formatMoney(row.totalAmount)}</span>
                    {row.gstType !== 'NOT_APPLICABLE' && <span className="block text-xs text-text-muted">GST {row.gstType === 'INCLUSIVE' ? 'inclusive' : 'exclusive'}</span>}
                  </TableCell>
                  <TableCell className={cn(CELL, row.payment && row.payment.remaining > 0 && 'font-medium text-danger-600')}>
                    {row.payment ? formatMoney(row.payment.remaining) : '-'}
                  </TableCell>
                  <TableCell className={CELL}>{row.currency}</TableCell>
                  <TableCell className={CELL}>
                    {requestReference(row)}
                    {row.documentCount > 0 && <Paperclip />}
                  </TableCell>
                  <TableCell className={CELL}>
                    <BrandCell platforms={row.platform ? [row.platform] : []} />
                  </TableCell>
                  <TableCell className={CELL}>
                    {row.containerNo ? (
                      <span className="inline-flex items-center gap-1">
                        {row.containerNo}
                        <CopyButton value={row.containerNo} label="Container no" />
                      </span>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell className={cn(CELL, 'whitespace-nowrap')}>{row.containerEta ? formatDay(row.containerEta, 'dd MMM yyyy') : '-'}</TableCell>
                  <TableCell className={CELL}>
                    {row.batchId ? (
                      <Link href={`/dashboard/finance/payment-request?tab=ALL&batchId=${row.batchId}`} onClick={(event) => event.stopPropagation()} className="whitespace-nowrap font-medium text-primary-600 hover:underline">
                        {formatBatchNo(row.batchId)}
                      </Link>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell className={cn(CELL, 'whitespace-nowrap')}>{formatDay(row.createdAt, 'dd MMM')}</TableCell>
                  <TableCell className={CELL}>
                    <RemarksCell remarks={row.remarks} author={row.requestedBy.name} date={row.createdAt} />
                  </TableCell>
                  <TableCell className={CELL}>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </TableCell>
                  <TableCell className={CELL}>
                    <StatusBadge label={payment.label} tone={payment.tone} />
                  </TableCell>
                  <TableCell className={CELL}>
                    <RowActionsMenu
                      label={`Payment#${row.id}`}
                      items={[
                        ...(row.canEdit ? [{ key: 'edit', label: 'Edit', onSelect: () => onEdit(row.id) }] : []),
                        ...(row.canEdit ? [{ key: 'delete', label: 'Delete', tone: 'danger' as const, onSelect: () => onDelete(row.id) }] : []),
                        { key: 'open', label: 'View details', onSelect: () => onOpen(row.id) },
                        ...(decidable
                          ? [
                              { key: 'approve', label: 'Approve', onSelect: () => onApprove(row.id), disabled: busy },
                              { key: 'reject', label: 'Reject', onSelect: () => onReject(row.id), disabled: busy, tone: 'danger' as const },
                            ]
                          : []),
                      ]}
                    />
                  </TableCell>
                </TableRow>
                {expanded && (
                  <TableRow>
                    <TableCell colSpan={COLS} className="bg-secondary-50/50">
                      <RequestPreview id={row.id} requestedBy={row.requestedBy.name ?? 'Unknown'} />
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            )
          })
        )}
      </TableBody>
    </Table>
  )
}
