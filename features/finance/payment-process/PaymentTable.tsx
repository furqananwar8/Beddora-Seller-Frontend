'use client'

import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { useRowHighlight } from '@/hooks/useRowHighlight'
import { ColumnResizeHandle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import React from 'react'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { paymentRequestHref, partnerProfileHref, purchaseOrderHref } from '@/utils/entityLinks'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { Page, PaymentDocumentListItem } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'
import { RemarksCell } from '../shared/RemarksCell'
import { toProperName } from '@/utils/format'
import { formatCurrencyAmount, formatDocNo, formatRequestNo } from '../shared/format'
import { PAYMENT_STATE_META, paymentStateOf } from '../shared/paymentState'
import { DOC_STATUS_META } from '../shared/statusMeta'
import { RowAction, RowActions } from './RowActions'

const HEAD = 'text-center align-middle'
const CELL = 'text-center align-middle'
/** Doc #, request and invoice / PO stay put while the rest scrolls sideways. */
const FROZEN_WIDTHS = [100, 120, 150]
const COLUMNS = 11

interface PaymentTableProps {
  page: Page<PaymentDocumentListItem> | undefined
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  onPageChange: (page: number) => void
  onOpen: (row: PaymentDocumentListItem) => void
  onAction: (row: PaymentDocumentListItem, action: RowAction) => void
}

export const PaymentTable: React.FC<PaymentTableProps> = ({ page, isLoading, isFetching, isError, onPageChange, onOpen, onAction }) => {
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const { frozen, resize: frozenBlock } = useFrozenColumns(FROZEN_WIDTHS, 'payment-process-frozen-width')
  const rows = page?.data ?? []
  const highlight = useRowHighlight(rows.map((row) => row.id))

  return (
    <div className={cn('overflow-hidden rounded-lg border border-border shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
      <div ref={fit.ref} style={fit.style} className="max-h-[calc(100vh-380px)] overflow-auto">
        <Table className="min-w-full" wrapperClassName="overflow-visible">
          <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
            <TableRow>
              <TableHead {...frozen.head(0)} className={cn(HEAD, frozen.head(0).className)}>Doc #</TableHead>
              <TableHead {...frozen.head(1)} className={cn(HEAD, frozen.head(1).className)}>Request</TableHead>
              <TableHead {...frozen.head(2)} className={cn(HEAD, frozen.head(2).className)}>
                Invoice / PO
                <ColumnResizeHandle resize={frozenBlock} column="frozen columns" prominent />
              </TableHead>
              <TableHead className={cn(HEAD, 'min-w-[160px] text-left')}>Partner</TableHead>
              <TableHead className={HEAD}>Amount</TableHead>
              <TableHead className={HEAD}>Paid</TableHead>
              <TableHead className={HEAD}>Balance</TableHead>
              <TableHead className={cn(HEAD, 'min-w-[180px]')}>Remarks</TableHead>
              <TableHead className={HEAD}>Status</TableHead>
              <TableHead className={cn(HEAD, 'min-w-[130px]')}>Payment status</TableHead>
              <TableHead className={HEAD}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={COLUMNS}>
                  <div className="flex justify-center py-12">
                    <Spinner />
                  </div>
                </TableCell>
              </TableRow>
            ) : isError || rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMNS}>
                  <div className={isError ? 'py-12 text-center font-medium text-danger-600' : 'py-12 text-center text-text-muted'}>
                    {isError ? 'Could not load payments.' : 'No approved requests awaiting payment.'}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const meta = DOC_STATUS_META[row.status]
                const payment = PAYMENT_STATE_META[paymentStateOf(row.paidAmount, row.amount, row.status)]
                return (
                  <TableRow key={row.id} {...highlight.rowProps(row.id)} className={cn('group/row', highlight.highlightClass(row.id))}>
                    <TableCell {...frozen.cell(0)} className={cn(CELL, frozen.cell(0).className)}>
                      <span className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => onOpen(row)} className="font-medium text-text-primary underline-offset-2 hover:underline">
                          {formatDocNo(row.id)}
                        </button>
                        <CopyButton value={formatDocNo(row.id)} label="Doc #" />
                      </span>
                    </TableCell>
                    <TableCell {...frozen.cell(1)} className={cn(CELL, 'whitespace-nowrap', frozen.cell(1).className)}>
                      <NewTabLink href={paymentRequestHref(row.requestId)} copyLabel="Request" className="font-medium">
                        {formatRequestNo(row.requestId)}
                      </NewTabLink>
                    </TableCell>
                    <TableCell {...frozen.cell(2)} className={cn(CELL, frozen.cell(2).className)}>
                      <div className="break-words">
                        {row.reference.value ? (
                          // A PO opens itself; an invoice lives on the request it was raised on
                          <NewTabLink href={row.reference.purchaseOrderId ? purchaseOrderHref(row.reference.purchaseOrderId) : paymentRequestHref(row.requestId)} copyLabel={row.reference.label}>
                            {row.reference.value}
                          </NewTabLink>
                        ) : (
                          '—'
                        )}
                      </div>
                      {row.containerNo && (
                        <div className="inline-flex items-center gap-1 break-words text-xs text-text-muted">
                          {row.containerNo}
                          <CopyButton value={row.containerNo} label="Container no" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className={CELL}>
                      <NewTabLink href={partnerProfileHref(row.partner.id)} copyLabel="Partner">
                        {toProperName(row.partner.name)}
                      </NewTabLink>
                    </TableCell>
                    <TableCell className={cn(CELL, 'whitespace-nowrap')}>{formatCurrencyAmount(row.currency, row.amount)}</TableCell>
                    <TableCell className={cn(CELL, 'whitespace-nowrap')}>{formatCurrencyAmount(row.currency, row.paidAmount)}</TableCell>
                    <TableCell className={cn(CELL, 'whitespace-nowrap font-medium')}>{formatCurrencyAmount(row.currency, row.balance)}</TableCell>
                    <TableCell className={CELL}>
                      <RemarksCell remarks={row.remarks} author={row.requestedBy.name} date={row.requestedAt} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <StatusBadge label={meta.label} tone={meta.tone} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <StatusBadge label={payment.label} tone={payment.tone} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <RowActions row={row} onSelect={(action) => onAction(row, action)} />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
      {page && (
        <PaginationFooter
          selectablePageSize
          page={page.page}
          pageSize={page.limit}
          totalItems={page.totalRecords}
          totalPages={page.totalPages}
          onPageChange={onPageChange}
          itemLabel="payments"
        />
      )}
    </div>
  )
}
