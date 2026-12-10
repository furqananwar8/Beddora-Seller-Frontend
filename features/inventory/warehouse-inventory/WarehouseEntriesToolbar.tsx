'use client'

import React from 'react'
import { ListDateFilter } from '@/components/date-range-picker/ListDateFilter'
import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { Button } from '@/design-system/buttons'
import { ANY_DATE } from '@/utils/dateRangeFilter'

export interface EntryFilters {
  search: string
  dateRange: DateRangeValue
}

export const NO_ENTRY_FILTERS: EntryFilters = { search: '', dateRange: ANY_DATE }

interface WarehouseEntriesToolbarProps {
  pending: EntryFilters
  applied: EntryFilters
  searchPlaceholder: string
  onChange: (next: EntryFilters) => void
  onApply: () => void
  onReset: () => void
}

/** Date range and search of a history. Nothing filters until Apply filter; Reset clears both. */
export const WarehouseEntriesToolbar: React.FC<WarehouseEntriesToolbarProps> = ({ pending, applied, searchPlaceholder, onChange, onApply, onReset }) => {
  const dirty = JSON.stringify(pending) !== JSON.stringify(applied)
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListDateFilter value={pending.dateRange} onApply={(dateRange) => onChange({ ...pending, dateRange })} />
      <input
        type="search"
        value={pending.search}
        onChange={(event) => onChange({ ...pending, search: event.target.value })}
        onKeyDown={(event) => event.key === 'Enter' && onApply()}
        placeholder={searchPlaceholder}
        aria-label="Search this history"
        className="ds-input ds-input-default min-w-[16rem] flex-1 rounded-lg sm:max-w-sm"
      />
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onReset}>
          Reset
        </Button>
        <Button type="button" variant="primary" disabled={!dirty} onClick={onApply}>
          Apply filter
        </Button>
      </div>
    </div>
  )
}
