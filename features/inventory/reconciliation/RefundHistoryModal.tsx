'use client'

import React, { useState } from 'react'
import { HistoryToolbar, type HistoryFilters } from '@/components/history-toolbar/HistoryToolbar'
import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetReconciliationRefundsQuery, type ReturnStatus } from '@/services/api/inventoryReconciliation.api'
import { cn } from '@/utils/cn'
import { orderDays } from './orderDays'

const PAGE_SIZE_SCOPE = 'refund-history'

type Filters = HistoryFilters & { status: ReturnStatus | 'all' }

const STATUS: Record<ReturnStatus, { label: string; tone: string }> = {
  RESTOCKED: { label: 'Restocked', tone: 'bg-emerald-50 text-emerald-700' },
  DAMAGED: { label: 'Damaged', tone: 'bg-rose-50 text-rose-700' },
  PENDING: { label: 'Pending return', tone: 'bg-warning-100 text-warning-700' },
}
const STATUS_OPTIONS = [{ value: 'all' as const, label: 'All' }, ...(Object.keys(STATUS) as ReturnStatus[]).map((value) => ({ value, label: STATUS[value].label }))]

interface RefundHistoryModalProps {
  channel: string
  channelLabel: string
  sku: string
  /** The order date range the screen shows: where the modal starts and what Reset returns to. */
  dateRange: DateRangeValue
  countries?: string
  onClose: () => void
}

/** Every refund of one channel SKU's orders, and whether the units came back. Mounted only while open. */
export const RefundHistoryModal: React.FC<RefundHistoryModalProps> = ({ channel, channelLabel, sku, dateRange, countries, onClose }) => {
  const initial: Filters = { search: '', status: 'all', dateRange }
  const [pending, setPending] = useState(initial)
  const [applied, setApplied] = useState(initial)
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(10, PAGE_SIZE_SCOPE)
  const { data, isLoading, isError } = useGetReconciliationRefundsQuery({
    channel,
    sku,
    countries,
    ...orderDays(applied.dateRange),
    status: applied.status === 'all' ? undefined : applied.status,
    search: applied.search.trim() || undefined,
    page,
    limit: pageSize,
  })
  const show = (next: Filters) => {
    setPending(next)
    setApplied(next)
    setPage(1)
  }

  return (
    <Modal isOpen onClose={onClose} title={`Refunds · ${sku}`} size="2xl" className="max-w-[90rem]" bodyClassName="flex flex-col">
      <p className="mb-3 text-sm text-text-muted">
        {channelLabel}
        {data && ` · ${data.totals.units} units refunded: ${data.totals.restocked} restocked, ${data.totals.damaged} damaged, ${data.totals.pending} pending return`}, newest first.
      </p>
      <HistoryToolbar pending={pending} applied={applied} searchPlaceholder="Search order or refund ID" onChange={setPending} onApply={() => show(pending)} onReset={() => show(initial)}>
        <SegmentedToggle ariaLabel="Return status" options={STATUS_OPTIONS} value={pending.status} onChange={(status) => setPending({ ...pending, status })} />
      </HistoryToolbar>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the refunds.</p>
      ) : !data?.data.length ? (
        <p className="py-6 text-center text-text-muted">No refunds match.</p>
      ) : (
        <div className="flex min-h-0 flex-col">
          {/* The table scrolls, not the modal: header and total row stick, the pager stays below */}
          <div className="min-h-[12rem] overflow-auto rounded-lg border border-border">
            <Table className="min-w-full" wrapperClassName="overflow-visible">
              <TableHeader className="sticky top-0 z-10 bg-secondary-50 shadow-sm text-xs uppercase tracking-wide text-text-muted">
                <TableRow>
                  {['Refund date', 'Order date', 'Order #', 'Refund ID', 'Reason', 'Units', 'Return status'].map((heading) => (
                    <TableHead key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((entry, index) => (
                  <TableRow key={`${entry.refundId}-${entry.orderId}-${index}`} className="text-center">
                    <TableCell className="whitespace-nowrap px-3 py-2">{new Date(entry.date).toLocaleDateString('en-CA')}</TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.orderDay}</TableCell>
                    <TableCell className="px-3 py-2 font-mono text-xs">{entry.orderId}</TableCell>
                    <TableCell className="px-3 py-2 font-mono text-xs">{entry.refundId}</TableCell>
                    <TableCell className="px-3 py-2">{entry.reason ?? '—'}</TableCell>
                    <TableCell className="px-3 py-2 font-semibold tabular-nums">{entry.quantity}</TableCell>
                    <TableCell className="px-3 py-2">
                      <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', STATUS[entry.status].tone)}>{STATUS[entry.status].label}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter className="sticky bottom-0 z-10 border-t border-border bg-secondary-50 text-center font-semibold">
                <TableRow>
                  <TableCell colSpan={5} className="px-3 py-2 text-left">
                    Total · {data.totalRecords} {data.totalRecords === 1 ? 'entry' : 'entries'}
                  </TableCell>
                  <TableCell className="px-3 py-2 tabular-nums">{data.totals.units}</TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          <PaginationFooter selectablePageSize pageSizeScope={PAGE_SIZE_SCOPE} page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="entries" />
        </div>
      )}
    </Modal>
  )
}
