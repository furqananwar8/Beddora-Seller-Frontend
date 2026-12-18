'use client'

import React, { useEffect, useState } from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Button } from '@/design-system/buttons'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow } from '@/design-system/tables'
import { usePageSize } from '@/hooks/usePageSize'
import { useReportExport } from '@/hooks/useReportExport'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useClaimHandoverOrdersMutation, useGetReadyHandoverOrdersQuery, type ReadyHandoverOrder } from '@/services/api/scanHandover.api'
import { ANY_DATE, LIST_DATE_PRESETS } from '@/utils/dateRangeFilter'
import { cn } from '@/utils/cn'
import { HoldBadge } from './HoldBadge'
import { LineCells, OrderLink, orderKey } from './OrderLinks'
import { ScanTrackingModal } from './ScanTrackingModal'

interface Filters extends Record<string, unknown> {
  search: string
  sku: string
  scannedOut: DateRangeValue
}
const DEFAULT_FILTERS: Filters = { search: '', sku: '', scannedOut: ANY_DATE }
const INPUT = 'ds-input ds-input-default rounded-lg'

/** Someone else holds it: it cannot be picked or scanned until they let go. */
const lockedByOther = (row: ReadyHandoverOrder) => Boolean(row.hold && !row.hold.mine)

/** Scanned Temu orders in no group yet: pick some, then scan their trackings and group them. */
export const ReadyOrdersTab: React.FC = () => {
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(10)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { applied, draft, setDraft, changed } = filters
  // Kept across pages and filters, so "select a few, search, select more" works
  const [selected, setSelected] = useState<Map<string, ReadyHandoverOrder>>(new Map())
  const [scanning, setScanning] = useState<ReadyHandoverOrder[] | null>(null)
  const [claim, { isLoading: claiming }] = useClaimHandoverOrdersMutation()
  const { warning, failure } = useApiFeedback()
  const { start } = useReportExport('scan-handover', { noun: 'handover PDF' })

  // Events keep the list current; the poll only covers a hold that ran out with nobody to announce it
  const { data, isLoading, isFetching, isError } = useGetReadyHandoverOrdersQuery({
    page,
    limit: pageSize,
    search: applied.search.trim() || undefined,
    sku: applied.sku.trim() || undefined,
    from: applied.scannedOut.startDate || undefined,
    to: applied.scannedOut.endDate || undefined,
  }, { pollingInterval: 30_000 })
  const rows = data?.data ?? []
  const pickable = rows.filter((row) => !lockedByOther(row))
  const allOnPage = pickable.length > 0 && pickable.every((row) => selected.has(orderKey(row)))

  // An order someone else took after it was picked leaves the pick, so the count never includes what cannot be scanned
  useEffect(() => {
    const taken = new Set(rows.filter(lockedByOther).map(orderKey))
    if (taken.size === 0) return
    setSelected((current) => (current.size && [...current.keys()].some((key) => taken.has(key)) ? new Map([...current].filter(([key]) => !taken.has(key))) : current))
  }, [rows])

  const toggle = (row: ReadyHandoverOrder) =>
    setSelected((current) => {
      const next = new Map(current)
      if (!next.delete(orderKey(row))) next.set(orderKey(row), row)
      return next
    })
  const togglePage = () =>
    setSelected((current) => {
      const next = new Map(current)
      for (const row of pickable) allOnPage ? next.delete(orderKey(row)) : next.set(orderKey(row), row)
      return next
    })

  // Holds the picked orders first; the ones someone else got to meanwhile are dropped from the pick and named
  const startScanning = async () => {
    try {
      const { held, busy } = await claim({ orders: [...selected.values()].map(({ market, orderId }) => ({ market, orderId })) }).unwrap()
      if (busy.length) {
        warning(`${busy.length} ${busy.length === 1 ? 'order is' : 'orders are'} being grouped by ${[...new Set(busy.map((order) => order.by))].join(', ')} and left out`)
        setSelected((current) => new Map([...current].filter(([key]) => !busy.some((order) => orderKey(order) === key))))
      }
      const heldKeys = new Set(held.map(orderKey))
      if (heldKeys.size) setScanning([...selected.values()].filter((row) => heldKeys.has(orderKey(row))))
    } catch (error) {
      failure(error, 'Could not reserve these orders')
    }
  }

  return (
    <>
      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Pick any combination, then apply</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="ho-search">
              <input id="ho-search" type="search" value={draft.search} onChange={(e) => setDraft('search', e.target.value)} placeholder="Order #, tracking # or SKU" className={INPUT} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Scanned out">
              <div className={cn('rounded-lg [&>div]:block [&>div]:w-full [&>div>button]:h-10 [&>div>button]:w-full [&>div>button]:py-0 [&>div>button>span]:flex-1 [&>div>button>span]:text-left', changed.has('scannedOut') && 'ring-1 ring-primary-500')}>
                <DateRangePicker value={draft.scannedOut} onChange={(range) => setDraft('scannedOut', range)} presets={LIST_DATE_PRESETS} placeholder="All time" />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="SKU" htmlFor="ho-sku">
              <input id="ho-sku" type="search" value={draft.sku} onChange={(e) => setDraft('sku', e.target.value)} placeholder="Any SKU" className={cn(INPUT, changed.has('sku') && 'ring-1 ring-primary-500')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-muted">
          <b className="text-text-primary">{selected.size} selected</b> · stays selected while you page or filter
          {selected.size > 0 && (
            <button type="button" className="ml-2 text-primary-600 hover:underline" onClick={() => setSelected(new Map())}>
              Clear
            </button>
          )}
        </p>
        <Button type="button" size="sm" disabled={selected.size === 0 || claiming} onClick={() => void startScanning()}>
          Scan tracking for {selected.size} selected
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
        <Table wrapperClassName="overflow-visible">
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 !text-left">
                <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={togglePage} disabled={pickable.length === 0} />
              </TableHead>
              <TableHead>Order</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead className="text-center">Qty</TableHead>
              <TableHead>Tracking</TableHead>
              <TableHead>Scanned out</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading || isError || rows.length === 0 ? (
              <TableStatusRow colSpan={6} loading={isLoading} tone={isError ? 'danger' : 'muted'}>
                {isError ? 'Could not load the scanned orders' : 'No scanned Temu orders are waiting to be grouped'}
              </TableStatusRow>
            ) : (
              rows.map((row) => (
                <TableRow key={orderKey(row)} className={cn(selected.has(orderKey(row)) && 'bg-secondary-50', lockedByOther(row) && 'bg-secondary-50/70 opacity-50', isFetching && 'opacity-60')}>
                  <TableCell className="align-middle">
                    <input type="checkbox" aria-label={`Select ${row.orderId}`} checked={selected.has(orderKey(row))} onChange={() => toggle(row)} disabled={lockedByOther(row)} />
                  </TableCell>
                  <TableCell className="text-center align-middle">
                    <OrderLink orderId={row.orderId} />
                  </TableCell>
                  <LineCells lines={row.lines} />
                  <TableCell className="text-center align-middle font-mono text-xs">{row.hold && lockedByOther(row) ? <HoldBadge hold={row.hold} /> : (row.trackingNumber ?? <span className="text-text-muted">—</span>)}</TableCell>
                  <TableCell className="whitespace-nowrap text-center align-middle text-xs">{new Date(row.scannedOutAt).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <PaginationFooter page={page} pageSize={pageSize} totalItems={data?.totalRecords ?? 0} totalPages={data?.totalPages ?? 1} onPageChange={setPage} selectablePageSize itemLabel="orders" />
      </div>

      {scanning && (
        <ScanTrackingModal
          orders={scanning}
          onClose={() => setScanning(null)}
          onGrouped={(handover) => {
            void start('pdf', { handoverId: handover.id })
            setSelected(new Map())
            setScanning(null)
          }}
        />
      )}
    </>
  )
}
