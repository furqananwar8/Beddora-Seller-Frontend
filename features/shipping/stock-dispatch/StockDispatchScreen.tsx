'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetPoWarehousesQuery } from '@/services/api/procurement.api'
import { useGetCustomerOptionsQuery } from '@/services/api/finance.api'
import { useDeleteStockDispatchMutation, useGetStockDispatchesQuery, type DispatchListItem, type DispatchStatus, type DispatchType } from '@/services/api/stockDispatch.api'
import { cn } from '@/utils/cn'
import { CURRENCIES } from '@/features/finance/shared/currency'
import { DISPATCH_BASE, DISPATCH_STATUS_OPTIONS, DISPATCH_TYPE_OPTIONS } from './dispatchMeta'
import { DispatchLegend } from './DispatchLegend'
import { DispatchTable } from './DispatchTable'

const PAGE_SIZE = 10

interface Filters extends Record<string, unknown> {
  search: string
  statuses: DispatchStatus[]
  types: DispatchType[]
  customerIds: number[]
  warehouseIds: number[]
  currencies: string[]
  date: DateRangeValue
}

const DEFAULT_FILTERS: Filters = {
  search: '',
  statuses: [],
  types: [],
  customerIds: [],
  warehouseIds: [],
  currencies: [],
  date: { startDate: null, endDate: null },
}

const CURRENCY_OPTIONS: FilterOption[] = CURRENCIES.map((value) => ({ value, label: value }))
const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : undefined)

export const StockDispatchScreen: React.FC = () => {
  const router = useRouter()
  const canWrite = useAppAbility().can('write', 'shipping:stock-dispatch')
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const { success, failure } = useApiFeedback()
  const [deleting, setDeleting] = useState<DispatchListItem | null>(null)
  const [deleteDispatch, { isLoading: removing }] = useDeleteStockDispatchMutation()

  const [page, setPage] = useState(1)
  const pageSize = usePageSize(PAGE_SIZE)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { applied, draft, setDraft, changed } = filters
  const box = (key: keyof Filters) => changed.has(key)

  const { data, isLoading, isFetching, isError } = useGetStockDispatchesQuery({
    page,
    limit: pageSize,
    search: applied.search.trim(),
    statuses: applied.statuses,
    types: applied.types,
    customerIds: applied.customerIds,
    warehouseIds: applied.warehouseIds,
    currencies: applied.currencies,
    from: day(applied.date.startDate),
    to: day(applied.date.endDate),
  })
  const { data: customers = [], isLoading: loadingCustomers } = useGetCustomerOptionsQuery()
  const { data: warehouses = [], isLoading: loadingWarehouses } = useGetPoWarehousesQuery()
  const customerOptions: FilterOption<number>[] = customers.map(({ id, name }) => ({ value: id, label: name }))
  const warehouseOptions: FilterOption<number>[] = warehouses.map(({ id, name }) => ({ value: id, label: name }))
  const filtered = Boolean(applied.search.trim()) || filters.appliedCount > 0

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await deleteDispatch(deleting.id).unwrap()
      success(`${deleting.ref} deleted`)
      setDeleting(null)
    } catch (error) {
      failure(error, `Could not delete ${deleting.ref}`)
    }
  }

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Stock dispatch</h1>
          <p className="text-sm text-text-muted">{data?.totalRecords ?? 0} {data?.totalRecords === 1 ? 'dispatch' : 'dispatches'}</p>
        </div>
        {canWrite && (
          <Link href={`${DISPATCH_BASE}/new`} className="ds-button ds-button-primary ds-button-sm">
            + New dispatch
          </Link>
        )}
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Pick any combination, then apply</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="dispatch-search">
              <input
                id="dispatch-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                placeholder="Dispatch #, customer, PO reference or SKU"
                className="ds-input ds-input-default rounded-lg"
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Status" htmlFor="dispatch-status">
              <FilterMultiSelect id="dispatch-status" options={DISPATCH_STATUS_OPTIONS} value={draft.statuses} onChange={(v) => setDraft('statuses', v)} anyLabel="Any status" highlighted={box('statuses')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Dispatch type" htmlFor="dispatch-type">
              <FilterMultiSelect id="dispatch-type" options={DISPATCH_TYPE_OPTIONS} value={draft.types} onChange={(v) => setDraft('types', v)} anyLabel="Any type" highlighted={box('types')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Customer" htmlFor="dispatch-customer">
              <FilterMultiSelect id="dispatch-customer" options={customerOptions} value={draft.customerIds} onChange={(v) => setDraft('customerIds', v)} anyLabel="Any customer" highlighted={box('customerIds')} loading={loadingCustomers} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Warehouse" htmlFor="dispatch-warehouse">
              <FilterMultiSelect id="dispatch-warehouse" options={warehouseOptions} value={draft.warehouseIds} onChange={(v) => setDraft('warehouseIds', v)} anyLabel="Any warehouse" highlighted={box('warehouseIds')} loading={loadingWarehouses} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Currency" htmlFor="dispatch-currency">
              <FilterMultiSelect id="dispatch-currency" options={CURRENCY_OPTIONS} value={draft.currencies} onChange={(v) => setDraft('currencies', v)} anyLabel="Any currency" highlighted={box('currencies')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Dispatch date">
              <div
                className={cn(
                  'rounded-lg [&>div]:block [&>div]:w-full [&>div>button]:h-10 [&>div>button]:w-full [&>div>button]:py-0 [&>div>button>span]:flex-1 [&>div>button>span]:text-left',
                  box('date') && 'ring-1 ring-primary-500'
                )}
              >
                <DateRangePicker value={draft.date} onChange={(range) => setDraft('date', range)} showPresets={false} placeholder="Any date range" />
              </div>
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-420px)] overflow-auto">
          <DispatchTable
            rows={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            filtered={filtered}
            canWrite={canWrite}
            onOpen={(row) => router.push(`${DISPATCH_BASE}/${row.id}`)}
            onDelete={setDeleting}
          />
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="dispatches" />}
      </div>

      <DispatchLegend />

      <ConfirmDialog isOpen={deleting !== null} title={`Delete ${deleting?.ref ?? 'dispatch'}`} confirmLabel="Delete dispatch" tone="danger" busy={removing} onConfirm={confirmDelete} onClose={() => setDeleting(null)}>
        <p>
          <strong>{deleting?.ref}</strong> ({deleting?.customer.name}) is deleted for good, with its products.
        </p>
      </ConfirmDialog>
    </Container>
  )
}
