'use client'

import React, { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { FilterBar, FilterItem, FunnelIcon } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { useFitToViewport } from '@/hooks/useFitToViewport'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetFeeChangesQuery, useUpdateFeeChangeMutation } from '@/services/api/feeAlerts.api'
import { cn } from '@/utils/cn'
import { MARKETPLACES } from '@/utils/marketplaces'
import { FEE_STATUSES, FEE_TYPES, STATUS_META, STATUS_OPTIONS } from './feeMeta'
import { FeeChangeDrawer } from './FeeChangeDrawer'
import { FeeChangesTable } from './FeeChangesTable'
import { DEFAULT_SCOPE, FeeScopeFields, scopeOf, type ScopeFilters } from './FeeScopeFields'
import type { FeeChangeRow, FeeStatus, FeeType } from './types'

const PAGE_SIZE = 20

interface Filters extends ScopeFilters {
  search: string
  statuses: FeeStatus[]
}

const DEFAULT_FILTERS: Filters = { ...DEFAULT_SCOPE, search: '', statuses: [] }

const csvParam = <T extends string>(value: string | null, allowed: readonly T[]): T[] => value?.split(',').filter((item): item is T => (allowed as readonly string[]).includes(item)) ?? []

/** The list's starting filters from the address: the Dashboard's cards open the list with the slice they counted. */
function filtersFromAddress(params: URLSearchParams | ReturnType<typeof useSearchParams>): Filters {
  return {
    ...DEFAULT_FILTERS,
    search: params.get('search') ?? '',
    statuses: csvParam(params.get('statuses'), FEE_STATUSES),
    feeTypes: csvParam<FeeType>(params.get('feeTypes'), FEE_TYPES),
    countries: csvParam(params.get('countries'), MARKETPLACES.map((marketplace) => marketplace.code)),
    range: { startDate: params.get('from'), endDate: params.get('to') },
  }
}

/** Alerts › Fees › Fee changes: every increase Amazon made to a fee, with the status PM managers work through. */
export const ChangesTab: React.FC = () => {
  const fit = useFitToViewport<HTMLDivElement>()
  const canManageStatus = useAppAbility().can('write', 'alerts:fees.manage-status')
  const { success, failure } = useApiFeedback()
  const params = useSearchParams()
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(PAGE_SIZE)
  const [initial] = useState<Filters>(() => filtersFromAddress(params))
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1), initial)
  const { draft, setDraft, applied, changed } = filters
  const [openId, setOpenId] = useState<number | null>(null)
  const [update] = useUpdateFeeChangeMutation()

  const { data, isLoading, isFetching, isError } = useGetFeeChangesQuery({ page, limit: pageSize, search: applied.search.trim(), statuses: applied.statuses, ...scopeOf(applied) })

  const changeStatus = (row: FeeChangeRow, status: FeeStatus) =>
    void update({ id: row.id, status })
      .unwrap()
      .then(() => success(`${row.sku} is now ${STATUS_META[status].label.toLowerCase()}.`))
      .catch((error) => failure(error, 'Could not change the status'))

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Type a search or pick filters, then filter</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset} applyLabel="Filter" applyIcon={<FunnelIcon />}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="fee-search">
              <input
                id="fee-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && filters.apply()}
                placeholder="SKU, ASIN, product name…"
                className={cn('ds-input ds-input-default rounded-lg', changed.has('search') && 'border-primary-500 ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          <FeeScopeFields draft={draft} setDraft={setDraft} changed={changed} idPrefix="fee-changes" />
          <FilterItem>
            <FormField label="Status" htmlFor="fee-status">
              <FilterMultiSelect id="fee-status" options={STATUS_OPTIONS} value={draft.statuses} onChange={(value) => setDraft('statuses', value)} anyLabel="Any status" highlighted={changed.has('statuses')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className="max-h-[calc(100vh-320px)] min-h-[240px] overflow-auto">
          <FeeChangesTable rows={data?.data ?? []} isLoading={isLoading} isError={isError} filtered={filters.appliedCount > 0} canManageStatus={canManageStatus} onOpen={(row) => setOpenId(row.id)} onStatus={changeStatus} />
        </div>
        {data && data.totalRecords > 0 && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="fee changes" />}
      </div>

      <FeeChangeDrawer id={openId} canManageStatus={canManageStatus} onClose={() => setOpenId(null)} />
    </div>
  )
}
