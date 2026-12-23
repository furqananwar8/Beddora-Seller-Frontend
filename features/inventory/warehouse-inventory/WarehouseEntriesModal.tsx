'use client'

import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import React, { useEffect, useMemo, useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { usePageSize } from '@/hooks/usePageSize'
import { dateBounds } from '@/utils/dateRangeFilter'
import { NO_ENTRY_FILTERS, WarehouseEntriesToolbar, type EntryFilters } from './WarehouseEntriesToolbar'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { CONTAINER_ROUTES } from '@/features/procurement/containers/routes'
import { orderSearchHref } from '@/features/shipping/shippingMeta'
import { cn } from '@/utils/cn'
import { useGetWarehouseEntriesQuery, type WarehouseEntry, type WarehouseEntryKind } from '@/services/api/warehouseInventory.api'

const PAGE_SIZE_SCOPE = 'warehouse-entries'

interface WarehouseEntriesModalProps {
  /** The SKU and which count was clicked; null keeps the modal closed. */
  target: { product: { id: number; sku: string; name: string }; kind: WarehouseEntryKind } | null
  onClose: () => void
  /** Shows the other history (a damaged return is listed in both). */
  onSwitch?: (kind: WarehouseEntryKind) => void
}

/** Where each kind of record opens: the container, the shipment in the Shipments list, the order in Shipping Orders. */
const recordHref = (record: NonNullable<WarehouseEntry['record']>) =>
  record.type === 'container' ? CONTAINER_ROUTES.detail(record.id) : record.type === 'order' ? orderSearchHref(record.id) : `/dashboard/inventory/shipments?search=${encodeURIComponent(`SHP-${record.id.padStart(4, '0')}`)}`

const KIND_LABEL: Record<WarehouseEntryKind, string> = { units: 'Units', return: 'Returns', damaged: 'Damaged', 'platform-ca': 'Platform Canada', 'platform-us': 'Platform USA', 'in-transit': 'Intransit', total: 'Total available', pipeline: 'Total' }
const KIND_SUMMARY: Record<WarehouseEntryKind, string> = {
  units: 'net in our warehouse',
  return: 'added as returns',
  damaged: 'added as damaged',
  'platform-ca': 'at Amazon and Walmart Canada now (what the channels report, plus receipts they have not shown yet). Amazon daily movements of the last 90 days follow',
  'platform-us': 'at Amazon and Walmart USA now (what the channels report, plus receipts they have not shown yet). Amazon daily movements of the last 90 days follow',
  'in-transit': 'on their way: containers sailing to us and shipments Amazon or Walmart has not confirmed yet',
  total: 'available in total',
  pipeline: 'in total, available plus on their way',
}
const KIND_EMPTY: Record<WarehouseEntryKind, string> = {
  units: 'No units have moved in or out of the warehouse for this SKU.',
  return: 'Nothing was scanned in as a return for this SKU.',
  damaged: 'Nothing was scanned in as damaged for this SKU.',
  'platform-ca': 'Amazon and Walmart Canada have reported no stock for this SKU.',
  'platform-us': 'Amazon and Walmart USA have reported no stock for this SKU.',
  'in-transit': 'Nothing is on its way for this SKU.',
  total: 'No units are available for this SKU.',
  pipeline: 'No units are available or on their way for this SKU.',
}

/** What the search box matches, per history. */
const SEARCH_HINT: Partial<Record<WarehouseEntryKind, string>> = { units: 'Search container, packaging list or PO', 'in-transit': 'Search container or shipment' }

const WHEN = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/** Every time damaged units (or returns) were added for a SKU: when, how many, the screen (flow), record, direction and the scan session (opens its details in a new tab). */
export const WarehouseEntriesModal: React.FC<WarehouseEntriesModalProps> = ({ target, onClose, onSwitch }) => {
  const kind = target?.kind ?? 'damaged'
  // A breakdown (total, pipeline) is a short list of places: no date range, search or paging
  const breakdown = kind === 'total' || kind === 'pipeline'
  const pageSize = usePageSize(10, PAGE_SIZE_SCOPE)
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState<EntryFilters>(NO_ENTRY_FILTERS)
  const [applied, setApplied] = useState<EntryFilters>(NO_ENTRY_FILTERS)
  // A different SKU or history starts again from the newest entries, unfiltered
  useEffect(() => {
    setPage(1)
    setPending(NO_ENTRY_FILTERS)
    setApplied(NO_ENTRY_FILTERS)
  }, [target?.product.id, kind])
  const bounds = useMemo(() => dateBounds(applied.dateRange), [applied.dateRange])
  const { data: result, isLoading, isFetching, isError } = useGetWarehouseEntriesQuery({ productId: target?.product.id ?? 0, kind, page, limit: pageSize, search: applied.search.trim() || undefined, entry: kind === 'units' ? applied.entry : undefined, ...bounds }, { skip: !target })
  const data = result?.data ?? []
  const filtered = applied.search.trim() !== '' || applied.dateRange.startDate !== null || applied.entry !== 'all'
  const label = KIND_LABEL[kind]
  const units = result?.totals.units ?? 0
  const signed = kind === 'units' || kind === 'platform-ca' || kind === 'platform-us'

  return (
    <Modal isOpen={target !== null} onClose={onClose} title={target ? `${label} · ${target.product.sku}` : label} size="2xl" className="max-w-[90rem]" bodyClassName="flex flex-col">
      {target && (
        <p className="mb-3 text-sm text-text-muted">
          {target.product.name} · {units.toLocaleString('en-CA')} {units === 1 ? 'unit' : 'units'} {KIND_SUMMARY[kind]}
          {(kind === 'total' || kind === 'pipeline') ? '. Click a line to see what makes it up.' : ', newest first.'}
        </p>
      )}
      {!breakdown && (
        <WarehouseEntriesToolbar
          pending={pending}
          applied={applied}
          withEntryChoice={kind === 'units'}
          searchPlaceholder={SEARCH_HINT[kind] ?? 'Search record, screen or scan session'}
          onChange={setPending}
          onApply={() => {
            setApplied(pending)
            setPage(1)
          }}
          onReset={() => {
            setPending(NO_ENTRY_FILTERS)
            setApplied(NO_ENTRY_FILTERS)
            setPage(1)
          }}
        />
      )}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the entries.</p>
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-text-muted">{filtered ? 'No entries match this filter.' : KIND_EMPTY[kind]}</p>
      ) : (
        <div className={cn('flex min-h-0 flex-col', isFetching && 'opacity-70 transition-opacity')}>
        {/* The table scrolls, not the modal: header and total row stick, the pager stays below */}
          <div className="min-h-[12rem] overflow-auto rounded-lg border border-border">
          <Table className="min-w-full" wrapperClassName="overflow-visible">
            <TableHeader className="sticky top-0 z-10 bg-secondary-50 shadow-sm text-xs uppercase tracking-wide text-text-muted">
              <TableRow>
                {['Date', 'Units', 'Screen', 'Record', 'Direction', 'Session', 'Linked', 'By'].map((heading) => (
                  <TableHead key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                    {heading}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((entry) => (
                <TableRow key={entry.id} className={`border-t border-border text-center ${entry.short ? 'bg-warning-50' : ''}`}>
                  <TableCell className="whitespace-nowrap px-3 py-2">{WHEN(entry.at)}</TableCell>
                  <TableCell className={`px-3 py-2 font-semibold tabular-nums ${entry.units < 0 || entry.short ? 'text-warning-700' : ''}`}>
                    {entry.short ? '−' : signed && entry.units > 0 ? '+' : ''}
                    {entry.units.toLocaleString('en-CA')}
                  </TableCell>
                  <TableCell className="min-w-[10rem] whitespace-normal break-words px-3 py-2">
                    {entry.opens ? (
                      <button type="button" onClick={() => onSwitch?.(entry.opens!)} title="Show the entries behind this count" className="font-semibold text-primary-600 hover:underline">
                        {entry.screen}
                      </button>
                    ) : (
                      entry.screen
                    )}
                    {entry.short && (
                      <span className="block text-xs font-normal text-text-muted">
                        <NewTabLink href={`/dashboard/procurement/packaging-lists/${entry.short.packagingList.id}`} title="Open this packaging list in a new tab">{entry.short.packagingList.label}</NewTabLink>
                        {' · '}
                        <NewTabLink href={`/dashboard/procurement/purchase-orders/${entry.short.purchaseOrder.id}`} title="Open this purchase order in a new tab">{entry.short.purchaseOrder.label}</NewTabLink>
                      </span>
                    )}
                    {entry.tag === 'excess' && <span className="ml-2 rounded-full bg-warning-100 px-2 py-0.5 text-xs font-semibold text-warning-700">Excess</span>}
                    {entry.note && !['units', 'damaged', 'return'].includes(kind) && <span className="block text-xs text-text-muted">{entry.note}</span>}
                  </TableCell>
                  <TableCell className="min-w-[16rem] max-w-none overflow-visible text-clip whitespace-normal break-words px-3 py-2 font-mono text-xs [&_a]:whitespace-normal [&_a]:break-words">
                    {entry.ref && entry.record ? (
                      <NewTabLink href={recordHref(entry.record)} title={`Open this ${entry.record.type} in a new tab`}>
                        {entry.ref}
                      </NewTabLink>
                    ) : (
                      entry.ref ?? '—'
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{entry.direction === 'IN' ? 'Inventory In' : entry.direction === 'OUT' ? 'Inventory Out' : '—'}</TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">
                    {entry.sessionId !== null && entry.session ? (
                      <NewTabLink href={`/dashboard/barcode/session/${entry.sessionId}`} title="Open this scan session in a new tab" className="font-mono text-xs font-semibold">
                        {entry.session}
                      </NewTabLink>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">
                    {entry.linked ? (
                      <button
                        type="button"
                        onClick={() => onSwitch?.(entry.linked === 'return' ? 'return' : 'damaged')}
                        title={entry.linked === 'return' ? 'This damaged unit came back as a return. Show the return entry' : 'This return came back damaged. Show its damaged entry'}
                        className="rounded-full bg-warning-100 px-2 py-0.5 text-xs font-semibold text-warning-700 hover:underline"
                      >
                        {entry.linked === 'return' ? 'From return' : 'Also damaged'}
                      </button>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{entry.by ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            {!breakdown && result && (
              <TableFooter className="sticky bottom-0 z-10 border-t border-border bg-secondary-50 text-center font-semibold">
                <TableRow>
                  <TableCell className="px-3 py-2 text-left">Total · {result.totalRecords.toLocaleString('en-CA')} {result.totalRecords === 1 ? 'entry' : 'entries'}</TableCell>
                  <TableCell className="px-3 py-2 tabular-nums">
                    {result.totals.units.toLocaleString('en-CA')}
                    {(result.totals.short ?? 0) > 0 && <span className="block text-xs text-warning-700">−{result.totals.short!.toLocaleString('en-CA')} short</span>}
                  </TableCell>
                  <TableCell colSpan={6} />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
        {!breakdown && result && <PaginationFooter selectablePageSize pageSizeScope={PAGE_SIZE_SCOPE} page={result.page} pageSize={result.limit} totalItems={result.totalRecords} totalPages={result.totalPages} onPageChange={setPage} itemLabel="entries" />}
        </div>
      )}
    </Modal>
  )
}
