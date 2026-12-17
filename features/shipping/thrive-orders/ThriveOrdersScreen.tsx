'use client'

import React, { useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Input } from '@/design-system/inputs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { useDebounce } from '@/hooks/useDebounce'
import { useGetThreePlOrdersQuery } from '@/services/api/threepl.api'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Button } from '@/design-system/buttons'
import { PullOrdersModal } from './PullOrdersModal'
import { ThriveOrderDetails } from './ThriveOrderDetails'

const COLUMNS = ['Order', 'Source', 'Reference', 'Shipped', 'Ship to', 'Carrier', 'Tracking', 'SKUs']
const PAGE_SIZE = 50

export const ThriveOrdersScreen: React.FC = () => {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<number | null>(null)
  const [pulling, setPulling] = useState(false)
  const canPull = useAppAbility().can('write', 'settings:threepl-stats')
  const term = useDebounce(search, 400)
  const { data, isFetching, isError } = useGetThreePlOrdersQuery({ search: term || undefined, page, limit: PAGE_SIZE })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
      <Input placeholder="Search reference, PO, source, ship-to, tracking or SKU" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="max-w-sm" />
      {canPull && <Button variant="outline" onClick={() => setPulling(true)}>Pull older orders</Button>}
      </div>
      <PullOrdersModal isOpen={pulling} onClose={() => setPulling(false)} />
      <div className={`overflow-x-auto rounded-lg border border-border bg-surface ${TABLE_STATUS_VIEWPORT}`}>
        <Table className="min-w-[800px]">
          <TableHeader>
            <TableRow>
              {COLUMNS.map((label) => <TableHead key={label} className="text-left">{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && isFetching && <TableStatusRow colSpan={COLUMNS.length} loading />}
            {isError && <TableStatusRow colSpan={COLUMNS.length} tone="danger">Could not load the Thrive orders.</TableStatusRow>}
            {data?.data.length === 0 && <TableStatusRow colSpan={COLUMNS.length}>No Thrive orders yet. They appear after the Shipped orders job runs.</TableStatusRow>}
            {data?.data.map((order) => (
              <TableRow key={order.orderId} className="cursor-pointer" onClick={() => setOpenId(order.orderId)}>
                <TableCell>{order.orderId}</TableCell>
                <TableCell>{order.importChannelName ?? '–'}</TableCell>
                <TableCell>{order.referenceNum ?? '–'}</TableCell>
                <TableCell>{order.processDate ? new Date(order.processDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</TableCell>
                <TableCell>{[order.shipToName, [order.shipToCity, order.shipToState].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '–'}</TableCell>
                <TableCell>{[order.carrier, order.carrierService].filter(Boolean).join(' · ') || '–'}</TableCell>
                <TableCell>{order.trackingNumber ?? '–'}</TableCell>
                <TableCell>
                  {order.items.map((item) => (
                    <p key={item.sku} className="flex items-center gap-2">
                      <span className="font-mono text-xs">{item.sku}</span> × {item.qty}
                      {!item.mapped && <StatusBadge label="unmapped" tone="warning" />}
                    </p>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ThriveOrderDetails orderId={openId} onClose={() => setOpenId(null)} />
      {data && <PaginationFooter page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="orders" />}
    </div>
  )
}
