'use client'

import React, { useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetReconciliationOrdersQuery, type OrderEntryKind } from '@/services/api/inventoryReconciliation.api'

const PAGE_SIZE_SCOPE = 'order-entries'

export interface DayRange {
  dayFrom: string
  dayTo: string
}

export interface OrderEntriesTarget extends Partial<DayRange> {
  channel: string
  sku: string
  kind: OrderEntryKind
}

const TITLE: Record<OrderEntryKind, string> = { scanned: 'Scanned', pending: 'Pending scan' }

interface OrderEntriesModalProps {
  target: OrderEntriesTarget
  channelLabel: string
  /** The order days the screen shows. */
  range: { from: string; to: string; countries?: string }
  onClose: () => void
}

/** The orders behind one Scanned or Pending Scan figure. Mounted only while open. */
export const OrderEntriesModal: React.FC<OrderEntriesModalProps> = ({ target, channelLabel, range, onClose }) => {
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(10, PAGE_SIZE_SCOPE)
  const { data, isLoading, isError } = useGetReconciliationOrdersQuery({ ...target, ...range, page, limit: pageSize })
  const days = target.dayFrom ? (target.dayFrom === target.dayTo ? target.dayFrom : `${target.dayFrom} to ${target.dayTo}`) : `${range.from} to ${range.to}`

  return (
    <Modal isOpen onClose={onClose} title={`${TITLE[target.kind]} · ${target.sku}`} size="2xl" bodyClassName="flex flex-col">
      <p className="mb-3 text-sm text-text-muted">
        {channelLabel} · ordered {days}
        {data && ` · ${data.totals.units} units in ${data.totalRecords} ${data.totalRecords === 1 ? 'order' : 'orders'}`}
      </p>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the orders.</p>
      ) : !data?.data.length ? (
        <p className="py-6 text-center text-text-muted">No orders.</p>
      ) : (
        <div className="flex min-h-0 flex-col">
          <div className="min-h-[12rem] overflow-auto rounded-lg border border-border">
            <Table className="min-w-full" wrapperClassName="overflow-visible">
              <TableHeader className="sticky top-0 z-10 bg-secondary-50 shadow-sm text-xs uppercase tracking-wide text-text-muted">
                <TableRow>
                  {['Order date', 'Order #', 'Expected', 'Scanned', 'Pending', 'Scan record'].map((heading) => (
                    <TableHead key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((entry) => (
                  <TableRow key={`${entry.market}-${entry.orderId}`} className="text-center">
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.orderDay}</TableCell>
                    <TableCell className="px-3 py-2 font-mono text-xs">{entry.orderId}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.expected ?? '—'}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.scanned}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.pending}</TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.fromSheet ? 'Old warehouse sheet' : entry.scanned ? 'App scan' : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <PaginationFooter selectablePageSize pageSizeScope={PAGE_SIZE_SCOPE} page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="orders" />
        </div>
      )}
    </Modal>
  )
}
