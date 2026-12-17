'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ExportExcelButton } from '@/components/export-button/ExportExcelButton'
import { FilterBar, FilterItem, FunnelIcon } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Button } from '@/design-system/buttons'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { useAppAbility } from '@/hooks/useAppAbility'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetThreePlOrderChannelsQuery, useGetThreePlOrdersQuery } from '@/services/api/threepl.api'
import { cn } from '@/utils/cn'
import { ChannelBadge } from '../shared/ChannelBadge'
import type { PlatformId } from '../types'
import { PullOrdersModal } from './PullOrdersModal'
import { ThriveOrderDetails } from './ThriveOrderDetails'

const COLUMNS = ['Order', 'Channel', 'Reference', 'Shipped', 'Ship to', 'Carrier', 'Tracking', 'SKUs']
const PAGE_SIZE = 20
const CELL = 'text-center'
const DEFAULT_FILTERS = { search: '', channels: [] as string[] }
const skuMappingHref = (sku: string) => `/dashboard/inventory/sku-mapping?${new URLSearchParams({ channel: 'thrive', search: sku })}`

export const ThriveOrdersScreen: React.FC = () => {
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<number | null>(null)
  const [pulling, setPulling] = useState(false)
  const canPull = useAppAbility().can('write', 'settings:threepl-stats')
  const pageSize = usePageSize(PAGE_SIZE)
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { draft, setDraft, applied, changed } = filters
  // A new rows-per-page choice starts again from the first page
  useEffect(() => setPage(1), [pageSize])
  const { data: channels = [], isLoading: loadingChannels } = useGetThreePlOrderChannelsQuery()
  const listFilters = { search: applied.search.trim() || undefined, channels: applied.channels.join(',') || undefined }
  const { data, isFetching, isError } = useGetThreePlOrdersQuery({ ...listFilters, page, limit: pageSize })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {canPull && <Button size="sm" variant="outline" onClick={() => setPulling(true)}>Pull older orders</Button>}
        <ExportExcelButton report="thrive-orders" noun="Thrive orders export" filters={listFilters} paging={data} />
      </div>
      <PullOrdersModal isOpen={pulling} onClose={() => setPulling(false)} />

      <div className="rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Type a search or pick filters, then filter</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset} applyLabel="Filter" applyIcon={<FunnelIcon />}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="thrive-search">
              <input
                id="thrive-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && filters.apply()}
                placeholder="Reference, PO, source, ship-to, tracking or SKU"
                className={cn('ds-input ds-input-default rounded-lg', changed.has('search') && 'border-primary-500 ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Channel" htmlFor="thrive-channel">
              <FilterMultiSelect id="thrive-channel" options={channels.map(({ id, label }) => ({ value: id, label }))} value={draft.channels} onChange={(value) => setDraft('channels', value)} anyLabel="All channels" highlighted={changed.has('channels')} loading={loadingChannels} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        {/* Fitted to the window, like Shipping > Orders: the page itself never scrolls, the table does */}
        <div ref={fit.ref} style={fit.style} className={cn('relative max-h-[calc(100vh-320px)] min-h-[240px] overflow-auto', TABLE_STATUS_VIEWPORT)}>
          {/* This box scrolls, so the table's own wrapper must not: its sideways scrollbar would sit under the last row */}
          <Table className="min-w-[800px]" wrapperClassName="overflow-visible">
            <TableHeader>
              <TableRow>
                {COLUMNS.map((label) => <TableHead key={label} className={CELL}>{label}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {!data && isFetching && <TableStatusRow colSpan={COLUMNS.length} loading />}
              {isError && <TableStatusRow colSpan={COLUMNS.length} tone="danger">Could not load the Thrive orders.</TableStatusRow>}
              {data?.data.length === 0 && <TableStatusRow colSpan={COLUMNS.length}>{filters.activeCount ? 'No Thrive orders match these filters.' : 'No Thrive orders yet. They appear after the Shipped orders job runs.'}</TableStatusRow>}
              {data?.data.map((order) => (
                <TableRow key={order.orderId} className="cursor-pointer" onClick={() => setOpenId(order.orderId)}>
                  <TableCell className={CELL}>{order.orderId}</TableCell>
                  <TableCell className={CELL}>
                    {order.channel ? <span className="inline-flex"><ChannelBadge channel={order.channel.id as PlatformId} /></span> : '–'}
                  </TableCell>
                  <TableCell className={CELL}>{order.referenceNum ?? '–'}</TableCell>
                  <TableCell className={CELL}>{order.processDate ? new Date(order.processDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</TableCell>
                  <TableCell className={CELL}>{[order.shipToName, [order.shipToCity, order.shipToState].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '–'}</TableCell>
                  <TableCell className={CELL}>{[order.carrier, order.carrierService !== order.carrier ? order.carrierService : null].filter(Boolean).join(' · ') || '–'}</TableCell>
                  <TableCell className={CELL}>{order.trackingNumber ?? '–'}</TableCell>
                  <TableCell className={CELL}>
                    {order.items.map((item) => (
                      <div key={item.sku} className="py-0.5">
                        <Link href={skuMappingHref(item.sku)} onClick={(event) => event.stopPropagation()} title="Open in SKU Mapping" className="font-mono text-xs text-primary-600 hover:underline">{item.sku}</Link> × {item.qty}
                        {!item.mapped && <div><StatusBadge label="unmapped" tone="warning" /></div>}
                      </div>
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
