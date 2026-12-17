'use client'

import React, { useEffect, useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Input } from '@/design-system/inputs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { useDebounce } from '@/hooks/useDebounce'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { usePageSize } from '@/hooks/usePageSize'
import { cn } from '@/utils/cn'
import { useGetThreePlOrdersQuery } from '@/services/api/threepl.api'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Button } from '@/design-system/buttons'
import { ChannelBadge } from '../shared/ChannelBadge'
import type { PlatformId } from '../types'
import { PullOrdersModal } from './PullOrdersModal'
import { ThriveOrderDetails } from './ThriveOrderDetails'

const COLUMNS = ['Order', 'Channel', 'Reference', 'Shipped', 'Ship to', 'Carrier', 'Tracking', 'SKUs']
const PAGE_SIZE = 20
const CELL = 'text-center'

export const ThriveOrdersScreen: React.FC = () => {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<number | null>(null)
  const [pulling, setPulling] = useState(false)
  const canPull = useAppAbility().can('write', 'settings:threepl-stats')
  const pageSize = usePageSize(PAGE_SIZE)
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const term = useDebounce(search, 400)
  // A new rows-per-page choice starts again from the first page
  useEffect(() => setPage(1), [pageSize])
  const { data, isFetching, isError } = useGetThreePlOrdersQuery({ search: term || undefined, page, limit: pageSize })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
      <Input placeholder="Search reference, PO, source, ship-to, tracking or SKU" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="max-w-sm" />
      {canPull && <Button variant="outline" onClick={() => setPulling(true)}>Pull older orders</Button>}
      </div>
      <PullOrdersModal isOpen={pulling} onClose={() => setPulling(false)} />
      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        {/* Fitted to the window, like Shipping > Orders: the page itself never scrolls, the table does */}
        <div ref={fit.ref} style={fit.style} className={cn('relative max-h-[calc(100vh-320px)] min-h-[240px] overflow-auto', TABLE_STATUS_VIEWPORT)}>
        <Table className="min-w-[800px]">
          <TableHeader>
            <TableRow>
              {COLUMNS.map((label) => <TableHead key={label} className={CELL}>{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!data && isFetching && <TableStatusRow colSpan={COLUMNS.length} loading />}
            {isError && <TableStatusRow colSpan={COLUMNS.length} tone="danger">Could not load the Thrive orders.</TableStatusRow>}
            {data?.data.length === 0 && <TableStatusRow colSpan={COLUMNS.length}>No Thrive orders yet. They appear after the Shipped orders job runs.</TableStatusRow>}
            {data?.data.map((order) => (
              <TableRow key={order.orderId} className="cursor-pointer" onClick={() => setOpenId(order.orderId)}>
                <TableCell className={CELL}>{order.orderId}</TableCell>
                <TableCell className={CELL}>
                  {order.channel ? <span className="inline-flex items-center gap-2"><ChannelBadge channel={order.channel.id as PlatformId} />{order.channel.label}</span> : '–'}
                </TableCell>
                <TableCell className={CELL}>{order.referenceNum ?? '–'}</TableCell>
                <TableCell className={CELL}>{order.processDate ? new Date(order.processDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</TableCell>
                <TableCell className={CELL}>{[order.shipToName, [order.shipToCity, order.shipToState].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '–'}</TableCell>
                <TableCell className={CELL}>{[order.carrier, order.carrierService !== order.carrier ? order.carrierService : null].filter(Boolean).join(' · ') || '–'}</TableCell>
                <TableCell className={CELL}>{order.trackingNumber ?? '–'}</TableCell>
                <TableCell className={CELL}>
                  {order.items.map((item) => (
                    <p key={item.sku} className="flex items-center justify-center gap-2">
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
        {data && data.totalRecords > 0 && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="orders" />}
      </div>
      <ThriveOrderDetails orderId={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
