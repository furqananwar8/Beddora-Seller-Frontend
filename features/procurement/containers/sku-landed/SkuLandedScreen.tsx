'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FilterMultiSelect } from '@/components/filter-bar/FilterMultiSelect'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { TreeTable, type TreeColumn } from '@/components/tree-table/TreeTable'
import { monthLabel } from '@/components/month-picker/MonthPicker'
import { SingleDatePicker } from '@/components/single-date-picker/SingleDatePicker'
import { Button } from '@/design-system/buttons'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import { useAppAbility } from '@/hooks/useAppAbility'
import { ExportExcelButton } from '@/components/export-button/ExportExcelButton'
import { formatCbmPerPiece } from '@/utils/cartonMetrics'
import { useGetSkuLandedQuery, type InboundChannel, type LandedAmounts, type OpexCountry, type SkuLandedRow } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { PLATFORM_META, PLATFORMS, PlatformBadge } from '../../shared/platformMeta'
import { LandedHistoryModal, type LandedHistoryTarget } from './LandedHistoryModal'
import { OpexMappingModal } from './OpexMappingModal'
import { LandedRouteBreakup } from './LandedRouteBreakup'
import { OverheadBreakdownModal, type OverheadTarget } from './OverheadBreakdownModal'
import { WarehouseOverheadModal } from './WarehouseOverheadModal'
import { defaultSkuLandedFilters, todayDay } from './skuLandedFilters'

import { usePageSize } from '@/hooks/usePageSize'
const PAGE_SIZE = 25
const muted = <span className="text-text-muted">—</span>
/** A country's warehouse cost / the CBM of its containers, read as a percentage (9,900 / 129.9 CBM = 76.21 %). */
const formatRate = (rate: number | null) => (rate === null ? '—' : `${rate.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`)
const money = (currency: string, value: number) => <span className="whitespace-nowrap tabular-nums">{formatCurrencyAmount(currency, value)}</span>
/** A landed cost opens its history; one that was never costed has none to show. */
const landed = (currency: keyof LandedAmounts, open: (target: LandedHistoryTarget) => void) => (row: SkuLandedRow) =>
  row.landedCost[currency] > 0 ? (
    <button type="button" title="See how this cost changed" className="underline-offset-2 hover:text-primary-700 hover:underline" onClick={() => open({ productId: row.product.id, sku: row.product.sku, currency, current: row.landedCost[currency] })}>
      {money(currency, row.landedCost[currency])}
    </button>
  ) : (
    muted
  )

/** Shipment cost columns, in screen order, under one "Shipment" heading. */
const SHIPMENT_COLUMNS: Array<{ channel: InboundChannel; header: string }> = [
  { channel: 'WALMART_WFS', header: 'WFS' },
  { channel: 'AMAZON_FBA', header: 'FBA' },
]

/** Warehouse overhead per unit, per country, under one "Warehouse overhead" heading. */
const OVERHEAD_COLUMNS: Array<{ country: OpexCountry; header: string }> = [
  { country: 'CA', header: 'Canada' },
  { country: 'US', header: 'USA' },
]

/** Route charge columns, under one "Route charges" heading: the USA fee of each non-warehouse route. */
const ROUTE_FEE_COLUMNS: Array<{ route: 'AWD' | 'FLOOR_LOADED'; header: string }> = [
  { route: 'AWD', header: 'AWD' },
  { route: 'FLOOR_LOADED', header: 'Floor Loaded' },
]

/** Fully loaded cost per landed currency, under one heading. */
const FULLY_LOADED_COLUMNS: Array<{ currency: keyof LandedAmounts; header: string }> = [
  { currency: 'CAD', header: 'CAD' },
  { currency: 'USD', header: 'USA' },
]

const columnsFor = (shipmentCurrency: string, opexCurrency: string, openHistory: (target: LandedHistoryTarget) => void, openOverhead: (target: OverheadTarget) => void): TreeColumn<SkuLandedRow>[] => [
  {
    key: 'sku',
    header: 'SKU',
    className: 'min-w-[220px] text-left',
    render: (row) => (
      <div>
        {row.unmatched ? (
          <span className="font-semibold text-text-primary">
            {row.product.sku}
            <span className="ml-2 rounded bg-warning-100 px-2 py-0.5 text-xs font-medium text-warning-800" title="Bind it to a product in SKU Mapping to see its costs">
              3PL · not bound
            </span>
          </span>
        ) : (
          <Link href={`/dashboard/procurement/products/${row.product.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-600 underline-offset-2 hover:underline">
            {row.product.sku}
          </Link>
        )}
        <div className="text-xs text-text-muted">
          {row.product.name}
          {row.cbmPerPiece !== null && ` · ${formatCbmPerPiece(row.cbmPerPiece)} CBM / piece`}
        </div>
      </div>
    ),
  },
  { key: 'brand', header: 'Brand', render: (row) => (row.unmatched ? muted : <PlatformBadge platform={row.product.platform} />) },
  { key: 'landedCad', header: 'Landed Cost (CAD)', render: landed('CAD', openHistory) },
  { key: 'landedUsd', header: 'Landed Cost (USA)', render: landed('USD', openHistory) },
  ...ROUTE_FEE_COLUMNS.map(({ route, header }): TreeColumn<SkuLandedRow> => ({
    key: `route-${route}`,
    header,
    group: 'Route charges',
    render: (row) => {
      const fee = row.breakup.USD?.groups.find((group) => group.route === route)?.routeFee
      return fee == null ? muted : money('USD', fee)
    },
  })),
  ...SHIPMENT_COLUMNS.map(({ channel, header }): TreeColumn<SkuLandedRow> => ({
    key: `shipment-${channel}`,
    header,
    group: 'Shipment',
    render: (row) => {
      const cost = row.shipmentCost[channel]
      return cost === null ? muted : money(shipmentCurrency, cost)
    },
  })),
  ...OVERHEAD_COLUMNS.map(({ country, header }): TreeColumn<SkuLandedRow> => ({
    key: `overhead-${country}`,
    header,
    group: 'Warehouse overhead',
    render: (row) => {
      const cost = row.warehouseOverhead[country]
      const { sku } = row.product
      const { cbmPerPiece } = row
      // A dash opens too: the chart shows which of cost or CBM is missing
      if (cbmPerPiece === null) return muted
      return (
        <button type="button" title="See how this is worked out" className="underline-offset-2 hover:text-primary-700 hover:underline" onClick={() => openOverhead({ sku, country, cbmPerPiece, current: cost })}>
          {cost === null ? muted : money(opexCurrency, cost)}
        </button>
      )
    },
  })),
  ...FULLY_LOADED_COLUMNS.map(({ currency, header }): TreeColumn<SkuLandedRow> => ({
    key: `fully-${currency}`,
    header,
    group: 'Fully loaded',
    render: (row) => {
      const breakup = row.breakup[currency]
      return breakup ? money(currency, breakup.fullyLoaded) : muted
    },
  })),
]

const BRAND_OPTIONS = PLATFORMS.map((value) => ({ value, label: PLATFORM_META[value].label }))
const CURRENCY_OPTIONS: Array<{ value: keyof LandedAmounts; label: string }> = [
  { value: 'CAD', label: 'CAD' },
  { value: 'USD', label: 'USD' },
]

/** Per SKU: its landed cost from containers in transit or delivered, and its shipment cost; opening one shows its timeline. */
export const SkuLandedScreen: React.FC = () => {
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const defaults = useMemo(defaultSkuLandedFilters, [])
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(PAGE_SIZE)
  const filters = useStagedFilters(defaults, () => setPage(1))
  const { draft, setDraft, applied, changed } = filters
  const query = { search: applied.search.trim(), asOf: applied.asOf, brands: applied.brands, currencies: applied.currencies }
  const { data, isLoading, isFetching, isError } = useGetSkuLandedQuery({ ...query, page, limit: pageSize })
  const opex = data?.opex
  const canWrite = useAppAbility().can('write', 'containers:sku-landed')
  const [dialog, setDialog] = useState<'overhead' | 'mapping' | null>(null)
  const [history, setHistory] = useState<LandedHistoryTarget | null>(null)
  const [overheadOf, setOverheadOf] = useState<OverheadTarget | null>(null)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">SKU Landed Cost</h1>
          <p className="text-sm text-text-muted">Landed cost per unit from every container in transit or delivered, route charges (AWD, floor loaded) and the fully loaded cost</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm" title="Warehouse overhead plus 3PL payments this month">
            Opex · {opex ? monthLabel(opex.month) : '—'} <span className="ml-2 font-semibold tabular-nums text-text-primary">{opex ? formatCurrencyAmount(opex.currency, opex.total) : '—'}</span>
            {opex && (
              <span className="ml-3 text-xs text-text-muted">
                Opex rate / CBM ({monthLabel(opex.ratePeriod.from)} – {monthLabel(opex.ratePeriod.to)}): {OVERHEAD_COLUMNS.map(({ country, header }) => `${header} ${formatRate(opex.countries[country].ratePerCbm)}`).join(' · ')}
              </span>
            )}
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => setDialog('overhead')}>
            Warehouse overhead
          </Button>
          <ExportExcelButton report="sku-landed" filters={query} noun="SKU landed cost export" paging={data} />
          {canWrite && (
            <Button type="button" size="sm" variant="outline" onClick={() => setDialog('mapping')}>
              Map expense columns
            </Button>
          )}
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Costs as they stood at the end of a day: today is worked out live, earlier days come from that day's snapshot</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="sl-search">
              <input
                id="sl-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && filters.apply()}
                placeholder="SKU, UPC, ASIN or product name"
                className={cn('ds-input ds-input-default rounded-lg', changed.has('search') && 'border-primary-500 ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="As of" htmlFor="sl-as-of">
              <div className={cn('rounded-lg', changed.has('asOf') && 'ring-1 ring-primary-500')}>
                <SingleDatePicker id="sl-as-of" value={draft.asOf} onChange={(value) => setDraft('asOf', value)} max={todayDay()} />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Brand" htmlFor="sl-brand">
              <FilterMultiSelect id="sl-brand" options={BRAND_OPTIONS} value={draft.brands} onChange={(value) => setDraft('brands', value)} anyLabel="All brands" highlighted={changed.has('brands')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Currency" htmlFor="sl-currency">
              <FilterMultiSelect id="sl-currency" options={CURRENCY_OPTIONS} value={draft.currencies} onChange={(value) => setDraft('currencies', value)} anyLabel="All currencies" highlighted={changed.has('currencies')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-300px)] overflow-auto">
          <TreeTable<SkuLandedRow>
            wrapperClassName="overflow-visible"
            columns={columnsFor(data?.shipmentCurrency ?? 'CAD', data?.opex.currency ?? 'CAD', setHistory, setOverheadOf)}
            rows={data?.data ?? []}
            getKey={(row) => row.product.id}
            renderDetail={(row) => <LandedRouteBreakup row={row} />}
            expandLabel="route breakup"
            isLoading={isLoading}
            isError={isError}
            emptyText={applied.search || applied.brands.length || applied.currencies.length ? 'No SKU matches.' : 'No SKUs yet.'}
            errorText="Could not load the SKU landed costs."
            headerTone="primary"
          />
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="SKUs" />}
      </div>

      <WarehouseOverheadModal open={dialog === 'overhead'} onClose={() => setDialog(null)} canEdit={canWrite} />
      <OpexMappingModal open={dialog === 'mapping'} onClose={() => setDialog(null)} />
      <LandedHistoryModal target={history} onClose={() => setHistory(null)} />
      <OverheadBreakdownModal target={overheadOf} month={applied.asOf.slice(0, 7)} onClose={() => setOverheadOf(null)} />
    </Container>
  )
}
