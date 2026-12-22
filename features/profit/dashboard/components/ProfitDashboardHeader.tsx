'use client'

import React from 'react'
import { ApplyFiltersButton } from './ApplyFiltersButton'
import { applyOnEnter } from '@/components/filter-bar/FilterBar'
import { Input } from '@/design-system/inputs'
import { MultiSelectInput } from '@/components/multi-select-input/MultiSelectInput'
import DateRangePicker, {
  DateRangeValue,
} from '@/components/date-range-picker/DateRangePicker'
import { MARKETPLACES } from '@/utils/marketplaces'

interface ProfitDashboardHeaderProps {
  searchTerm?: string
  onSearchChange?: (
    value: string
  ) => void

  dateRange?: DateRangeValue
  datePresets?: any[]
  keepOpenPresetIds?: string[]
  onDateRangeChange?: (
    range: DateRangeValue
  ) => void

  datePickerKey?: number

  dateDisplayFormat?: string
  datePlaceholder?: string

  marketplaces?: string[]
  onMarketplacesChange?: (
    value: string[]
  ) => void

  currency?: string
  onCurrencyChange?: (
    value: string
  ) => void

  currencyOptions?: {
    value: string
    label: string
  }[]

  onFilter?: () => void
  isFiltering?: boolean

  searchWidth?: string
  datePickerWidth?: string
  marketplaceWidth?: string
  currencyWidth?: string

  showSearch?: boolean
  showDateRange?: boolean
  showMarketplace?: boolean
  showCurrency?: boolean
  showFilterButton?: boolean

  disabled?: boolean

  /** Extra controls rendered between the date range and the marketplace dropdown. */
  extraFilters?: React.ReactNode
  /** Page actions at the right end of the row, after Apply Filters. */
  actions?: React.ReactNode
  /** Draft filters differ from the applied ones: Apply Filters gets primary styling. */
  filterPending?: boolean
  /** Note rendered under the filter row (e.g. "press Apply Filters"). */
  note?: React.ReactNode
  /** Let the filter row wrap onto several lines on narrow screens. */
  wrap?: boolean
  searchPlaceholder?: string
  /** Padding around the filter row. */
  paddingClassName?: string
}

export const ProfitDashboardHeader: React.FC<
  ProfitDashboardHeaderProps
> = ({
  searchTerm = '',
  onSearchChange,

  dateRange,
  datePresets = [],
  keepOpenPresetIds = [],
  onDateRangeChange,

  datePickerKey = 0,

  dateDisplayFormat = 'MMM d, yyyy',
  datePlaceholder = 'Select date range',

  marketplaces = [],
  onMarketplacesChange,

  currency = '',
  onCurrencyChange,

  currencyOptions = [
    {
      value: 'CAD',
      label: 'CAD',
    },
    {
      value: 'USD',
      label: 'USD',
    },
    {
      value: 'EUR',
      label: 'EUR',
    },
  ],

  onFilter,
  isFiltering = false,

  searchWidth = 'w-[55%]',
  datePickerWidth = 'shrink-0',
  marketplaceWidth = 'min-w-[160px] shrink-0',
  currencyWidth = 'min-w-[100px] shrink-0',

  showSearch = true,
  showDateRange = true,
  showMarketplace = true,
  showCurrency = true,
  showFilterButton = true,

  disabled = false,

  extraFilters,
  actions,
  filterPending = false,
  note,
  wrap = false,
  searchPlaceholder = 'Search',
  paddingClassName = 'px-6 py-4',
}) => {
  return (
    <div className="bg-surface-secondary border-b border-border mb-6" {...(showFilterButton && onFilter && !disabled && !isFiltering ? applyOnEnter(onFilter) : {})}>
      <div className={paddingClassName}>

        <div
          className={`flex items-center w-full ${
            wrap ? 'flex-wrap gap-y-3' : ''
          }`}
        >

          {/* SEARCH */}
          {showSearch && (
            <div
              className={`
                ${searchWidth}
                min-w-0
                shrink
              `}
            >
              <div className="relative">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>

                <Input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchTerm}
                  disabled={disabled}
                  onChange={(e) =>
                    onSearchChange?.(
                      e.target.value
                    )
                  }
                  className="
                    w-full
                    pl-10
                    pr-10
                    h-[42px]
                    py-0
                    bg-surface
                    border
                    border-border
                    rounded-lg
                    text-text-primary
                    placeholder:text-text-muted
                    focus:outline-none
                    focus:ring-2
                    focus:ring-primary-200
                    focus:border-primary-600
                  "
                />

                {/* Clears the whole search in one click */}
                {searchTerm && !disabled && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    title="Clear search"
                    onClick={() => onSearchChange?.('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:bg-surface-tertiary hover:text-text-primary"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* GAP BETWEEN SEARCH AND FILTERS */}
          {showSearch &&
            !wrap &&
            (showDateRange ||
              showMarketplace ||
              showCurrency ||
              showFilterButton) && (
              <div className="w-6 shrink-0" />
            )}

          {/* RIGHT SIDE CONTROLS */}
          <div
            className={`flex items-center gap-3 ${
              wrap ? 'flex-wrap' : 'shrink-0'
            }`}
          >

            {/* DATE RANGE */}
            {showDateRange &&
              dateRange &&
              onDateRangeChange && (
                <div
                  className={`${datePickerWidth} min-w-0`}
                >
                  <DateRangePicker
                    key={datePickerKey}
                    value={dateRange}
                    presets={datePresets}
                    keepOpenPresetIds={
                      keepOpenPresetIds
                    }
                    onChange={
                      onDateRangeChange
                    }
                    displayFormat={
                      dateDisplayFormat
                    }
                    placeholder={
                      datePlaceholder
                    }
                  />
                </div>
              )}

            {/* EXTRA FILTERS (optional) */}
            {extraFilters}

            {/* MARKETPLACE */}
            {showMarketplace &&
              onMarketplacesChange && (
                <div
                  className={`${marketplaceWidth} shrink-0`}
                >
                  <MultiSelectInput
                    title="Marketplace"
                    options={MARKETPLACES}
                    value={marketplaces}
                    onChange={
                      onMarketplacesChange
                    }
                  />
                </div>
              )}

            {/* CURRENCY */}
            {showCurrency &&
              onCurrencyChange && (
                <div
                  className={`${currencyWidth} shrink-0`}
                >
                  <MultiSelectInput
                    single
                    title="Currency"
                    options={currencyOptions.map(({ value, label }) => ({ id: value, name: label }))}
                    value={[currency]}
                    onChange={(value) => onCurrencyChange(value[0])}
                  />
                </div>
              )}

            {/* FILTER */}
            {showFilterButton && (
              <ApplyFiltersButton onClick={onFilter} pending={filterPending} disabled={disabled || isFiltering} />
            )}

            {actions}

          </div>
        </div>

        {note && <div className="mt-3">{note}</div>}
      </div>
    </div>
  )
}

export default ProfitDashboardHeader