'use client'

import React from 'react'
import { ListDateFilter } from '@/components/date-range-picker/ListDateFilter'
import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { Button } from '@/design-system/buttons'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import type { WarehouseEntryChoice } from '@/services/api/warehouseInventory.api'
import { ANY_DATE } from '@/utils/dateRangeFilter'

export interface EntryFilters {
  search: string
  dateRange: DateRangeValue
  /** Our warehouse history only. */
  entry: WarehouseEntryChoice
}

export const NO_ENTRY_FILTERS: EntryFilters = { search: '', dateRange: ANY_DATE, entry: 'all' }

interface WarehouseEntriesToolbarProps {
  pending: EntryFilters
  applied: EntryFilters
  searchPlaceholder: string
  /** Offers the All / Received / Short choice (our warehouse history). */
  withEntryChoice?: boolean
  onChange: (next: EntryFilters) => void
  onApply: () => void
  onReset: () => void
}

/** Date range, search and (our warehouse) the All / Received / Short choice. Nothing filters until Apply filter; Reset clears all. */
export const WarehouseEntriesToolbar: React.FC<WarehouseEntriesToolbarProps> = ({ pending, applied, searchPlaceholder, withEntryChoice, onChange, onApply, onReset }) => {
  const dirty = JSON.stringify(pending) !== JSON.stringify(applied)
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListDateFilter value={pending.dateRange} onApply={(dateRange) => onChange({ ...pending, dateRange })} />
      {withEntryChoice && (
        <SegmentedToggle
          ariaLabel="Show"
          options={[{ value: 'all', label: 'All' }, { value: 'received', label: 'Received' }, { value: 'short', label: 'Short' }]}
          value={pending.entry}
          onChange={(entry) => onChange({ ...pending, entry })}
        />
      )}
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
