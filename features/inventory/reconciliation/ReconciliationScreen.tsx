'use client'

import React, { useEffect, useMemo, useState } from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { ExportExcelButton } from '@/components/export-button/ExportExcelButton'
import { FILL_PICKER, FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { useFitToViewport } from '@/hooks/useFitToViewport'
import { usePageSize } from '@/hooks/usePageSize'
import { WarehouseEntriesModal } from '@/features/inventory/warehouse-inventory/WarehouseEntriesModal'
import { useGetReconciliationChannelsQuery, useGetReconciliationQuery, useGetReconciliationSkuOptionsQuery, type ReconciliationRow, type ReconciliationStatus } from '@/services/api/inventoryReconciliation.api'
import type { WarehouseEntryKind } from '@/services/api/warehouseInventory.api'
import { cn } from '@/utils/cn'
import { CancelledShipments } from './CancelledShipments'
import { ORDER_DATE_PRESETS, orderDays, thisMonth } from './orderDays'
import { ReconciliationSummary } from './ReconciliationSummary'
import { ReconciliationTable } from './ReconciliationTable'
import { OrderEntriesModal, type OrderEntriesTarget } from './OrderEntriesModal'
import { RefundHistoryModal } from './RefundHistoryModal'

type Filters = { search: string; marketplaces: string[]; channels: string[]; skus: string[]; mappedSkus: string[]; status: ReconciliationStatus[]; dateRange: DateRangeValue }

const toOptions = (skus: string[]) => skus.map((sku) => ({ value: sku, label: sku }))

const MARKETPLACE_OPTIONS: FilterOption<string>[] = [
  { value: 'CA', label: 'Canada' },
  { value: 'US', label: 'United States' },
]

const STATUS_OPTIONS: FilterOption<ReconciliationStatus>[] = [
  { value: 'mismatch', label: 'Mismatch' },
  { value: 'oldPending', label: 'Old pending scan' },
  { value: 'unmapped', label: 'Unmapped' },
]

export const ReconciliationScreen: React.FC = () => {
  const fit = useFitToViewport<HTMLDivElement>()
  const [page, setPage] = useState(1)
  const pageSize = usePageSize()
  const defaults = useMemo<Filters>(() => ({ search: '', marketplaces: [], channels: [], skus: [], mappedSkus: [], status: [], dateRange: thisMonth() }), [])
  const { draft, applied, setDraft, apply, reset, changed, activeCount } = useStagedFilters<Filters>(defaults, () => setPage(1))

  const query = {
    ...orderDays(applied.dateRange),
    countries: applied.marketplaces.join(',') || undefined,
    channels: applied.channels.join(',') || undefined,
    status: applied.status.join(',') || undefined,
    skus: applied.skus.join('\n') || undefined,
    mappedSkus: applied.mappedSkus.join('\n') || undefined,
    search: applied.search.trim() || undefined,
    page,
    limit: pageSize,
  }
  const { data: channels = [], isLoading: loadingChannels } = useGetReconciliationChannelsQuery()
  const { data, isLoading, isFetching, error } = useGetReconciliationQuery(query)
  // The SKU choices follow the marketplaces, channels and dates picked in the filters, applied or not
  const { currentData: skuOptions, isFetching: loadingSkus } = useGetReconciliationSkuOptionsQuery({ ...orderDays(draft.dateRange), countries: draft.marketplaces.join(',') || undefined, channels: draft.channels.join(',') || undefined })
  // A picked SKU the new marketplaces, channels or dates don't have is dropped, so no hidden choice filters the table
  useEffect(() => {
    if (!skuOptions) return
    const skus = draft.skus.filter((sku) => skuOptions.channelSkus.includes(sku))
    const mappedSkus = draft.mappedSkus.filter((sku) => skuOptions.mappedSkus.includes(sku))
    if (skus.length !== draft.skus.length) setDraft('skus', skus)
    if (mappedSkus.length !== draft.mappedSkus.length) setDraft('mappedSkus', mappedSkus)
  }, [skuOptions, draft.skus, draft.mappedSkus, setDraft])
  const channelLabel = (id: string) => channels.find((channel) => channel.id === id)?.label ?? id

  const [refundsOf, setRefundsOf] = useState<ReconciliationRow | null>(null)
  const [ordersOf, setOrdersOf] = useState<OrderEntriesTarget | null>(null)
  const [stock, setStock] = useState<{ product: { id: number; sku: string; name: string }; kind: WarehouseEntryKind } | null>(null)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Inventory Reconciliation</h1>
          <p className="mt-1 text-sm text-text-muted">Check that sold units left the warehouse and refunded units came back.</p>
        </div>
        <div className="flex items-center gap-2">
          <CancelledShipments filters={{ from: query.from, to: query.to, countries: query.countries, channels: query.channels }} channelLabel={channelLabel} />
          <ExportExcelButton report="inventory-reconciliation" filters={query} noun="reconciliation export" paging={data} />
        </div>
      </div>

      <div className="mb-4">
        <FilterBar pendingCount={changed.size} activeCount={activeCount} onApply={apply} onReset={reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="reconciliation-search">
              <input
                id="reconciliation-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                placeholder="Channel SKU, mapped SKU, product name, order no."
                className={cn('ds-input ds-input-default w-full rounded-lg', changed.has('search') && 'ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Marketplace" htmlFor="reconciliation-marketplaces">
              <FilterMultiSelect id="reconciliation-marketplaces" options={MARKETPLACE_OPTIONS} value={draft.marketplaces} onChange={(value) => setDraft('marketplaces', value)} anyLabel="All marketplaces" highlighted={changed.has('marketplaces')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Channels" htmlFor="reconciliation-channels">
              <FilterMultiSelect id="reconciliation-channels" options={channels.map(({ id, label }) => ({ value: id, label }))} value={draft.channels} onChange={(value) => setDraft('channels', value)} anyLabel="Any channel" loading={loadingChannels} highlighted={changed.has('channels')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Channel SKU" htmlFor="reconciliation-skus">
              <FilterMultiSelect id="reconciliation-skus" options={toOptions(skuOptions?.channelSkus ?? [])} value={draft.skus} onChange={(value) => setDraft('skus', value)} anyLabel="Any channel SKU" loading={loadingSkus} highlighted={changed.has('skus')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Mapped SKU" htmlFor="reconciliation-mapped-skus">
              <FilterMultiSelect id="reconciliation-mapped-skus" options={toOptions(skuOptions?.mappedSkus ?? [])} value={draft.mappedSkus} onChange={(value) => setDraft('mappedSkus', value)} anyLabel="Any mapped SKU" loading={loadingSkus} highlighted={changed.has('mappedSkus')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Order date">
              <div className={cn(FILL_PICKER, changed.has('dateRange') && 'ring-1 ring-primary-500')}>
                <DateRangePicker presets={ORDER_DATE_PRESETS} value={draft.dateRange} onChange={(range) => setDraft('dateRange', range)} />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Stock status" htmlFor="reconciliation-status">
              <FilterMultiSelect id="reconciliation-status" options={STATUS_OPTIONS} value={draft.status} onChange={(value) => setDraft('status', value)} anyLabel="Any status" highlighted={changed.has('status')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <ReconciliationSummary totals={data?.totals} />

      <div className={cn('overflow-hidden rounded-lg border border-border shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className={cn('max-h-[calc(100vh-320px)] overflow-auto', TABLE_STATUS_VIEWPORT)}>
          <ReconciliationTable
            rows={data?.data ?? []}
            isLoading={isLoading}
            error={error ? (('data' in error && (error.data as { error?: string })?.error) || 'Could not load the report.') : undefined}
            channelLabel={channelLabel}
            onOpenRefunds={setRefundsOf}
            onOpenOrders={(row, kind, days) => setOrdersOf({ channel: row.channel, sku: row.sku, kind, ...days })}
            onOpenStock={(mapped) => setStock({ product: { id: mapped.productId, sku: mapped.sku, name: mapped.sku }, kind: 'units' })}
          />
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="SKUs" />}
      </div>
      <p className="mt-2 px-1 text-xs text-text-muted">
        <b>Difference</b> = (Scanned + Pending Scan − Expected Out) + (Return Received − Refund). Warehouse-fulfilled orders only.
      </p>

      {refundsOf && <RefundHistoryModal channel={refundsOf.channel} channelLabel={channelLabel(refundsOf.channel)} sku={refundsOf.sku} dateRange={applied.dateRange} countries={query.countries} onClose={() => setRefundsOf(null)} />}
      {ordersOf && <OrderEntriesModal target={ordersOf} channelLabel={channelLabel(ordersOf.channel)} range={{ from: query.from, to: query.to, countries: query.countries }} onClose={() => setOrdersOf(null)} />}
      <WarehouseEntriesModal target={stock} onClose={() => setStock(null)} onSwitch={(kind) => setStock((current) => current && { ...current, kind })} />
    </Container>
  )
}
