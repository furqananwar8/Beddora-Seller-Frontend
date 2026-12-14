'use client'

import React, { useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Input } from '@/design-system/inputs'
import { useDebounce } from '@/hooks/useDebounce'
import { useGetThreePlOrdersQuery } from '@/services/api/threepl.api'

const HEAD = 'px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-3 py-2.5 align-top text-sm'
const PAGE_SIZE = 50

export const ThriveOrdersScreen: React.FC = () => {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const term = useDebounce(search, 400)
  const { data, isFetching } = useGetThreePlOrdersQuery({ search: term || undefined, page, limit: PAGE_SIZE })

  return (
    <div className="space-y-4">
      <Input placeholder="Search reference, tracking or SKU" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="max-w-sm" />
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[800px]">
          <thead className="border-b border-border">
            <tr>
              <th className={HEAD}>Order</th>
              <th className={HEAD}>Reference</th>
              <th className={HEAD}>Shipped</th>
              <th className={HEAD}>Carrier</th>
              <th className={HEAD}>Tracking</th>
              <th className={HEAD}>SKUs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.data.map((order) => (
              <tr key={order.orderId}>
                <td className={CELL}>{order.orderId}</td>
                <td className={CELL}>{order.referenceNum ?? '–'}</td>
                <td className={CELL}>{order.processDate ? new Date(order.processDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</td>
                <td className={CELL}>{order.carrier ?? '–'}</td>
                <td className={CELL}>{order.trackingNumber ?? '–'}</td>
                <td className={CELL}>
                  {order.items.map((item) => (
                    <p key={item.sku} className="flex items-center gap-2">
                      <span className="font-mono text-xs">{item.sku}</span> × {item.qty}
                      {!item.mapped && <StatusBadge label="unmapped" tone="warning" />}
                    </p>
                  ))}
                </td>
              </tr>
            ))}
            {data && data.data.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-text-muted">No Thrive orders yet. They appear after the Shipped orders job runs.</td></tr>
            )}
            {!data && isFetching && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-sm text-text-muted">Loading…</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {data && <PaginationFooter page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="orders" />}
    </div>
  )
}
