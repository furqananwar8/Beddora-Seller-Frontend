'use client'

import React from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { FILL_PICKER, FilterItem } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { FormField } from '@/components/form-field/FormField'
import { cn } from '@/utils/cn'
import { MARKETPLACES } from '@/utils/marketplaces'
import { FEE_TYPE_OPTIONS } from './feeMeta'
import type { FeeScope, FeeType } from './types'

/** The filters both tabs share: marketplace, fee type and the day the increase was seen. */
export interface ScopeFilters extends Record<string, unknown> {
  countries: string[]
  feeTypes: FeeType[]
  range: DateRangeValue
}

export const DEFAULT_SCOPE: ScopeFilters = { countries: [], feeTypes: [], range: { startDate: null, endDate: null } }

const MARKETPLACE_OPTIONS: FilterOption<string>[] = MARKETPLACES.map((marketplace) => ({ value: marketplace.code, label: marketplace.name }))
const day = (value: string | null) => (value ? value.slice(0, 10) : undefined)

export const scopeOf = (filters: ScopeFilters): FeeScope => ({ countries: filters.countries, feeTypes: filters.feeTypes, from: day(filters.range.startDate), to: day(filters.range.endDate) })

interface Props {
  draft: ScopeFilters
  setDraft: <K extends keyof ScopeFilters>(key: K, value: ScopeFilters[K]) => void
  changed: ReadonlySet<PropertyKey>
  /** Makes the box ids unique when both tabs render. */
  idPrefix: string
}

export const FeeScopeFields: React.FC<Props> = ({ draft, setDraft, changed, idPrefix }) => (
  <>
    <FilterItem>
      <FormField label="Marketplace" htmlFor={`${idPrefix}-marketplace`}>
        <FilterMultiSelect id={`${idPrefix}-marketplace`} options={MARKETPLACE_OPTIONS} value={draft.countries} onChange={(value) => setDraft('countries', value)} anyLabel="All marketplaces" highlighted={changed.has('countries')} />
      </FormField>
    </FilterItem>
    <FilterItem>
      <FormField label="Fee type" htmlFor={`${idPrefix}-fee-type`}>
        <FilterMultiSelect id={`${idPrefix}-fee-type`} options={FEE_TYPE_OPTIONS} value={draft.feeTypes} onChange={(value) => setDraft('feeTypes', value)} anyLabel="All fee types" highlighted={changed.has('feeTypes')} />
      </FormField>
    </FilterItem>
    <FilterItem>
      <FormField label="Increase date">
        <div className={cn(FILL_PICKER, changed.has('range') && 'ring-1 ring-primary-500')}>
          <DateRangePicker value={draft.range} onChange={(range) => setDraft('range', range)} showPresets={false} placeholder="Any date" />
        </div>
      </FormField>
    </FilterItem>
  </>
)
