'use client'

import React from 'react'
import { ListDateFilter } from '@/components/date-range-picker/ListDateFilter'
import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { Button } from '@/design-system/buttons'

export interface HistoryFilters {
  search: string
  dateRange: DateRangeValue
}

interface HistoryToolbarProps<T extends HistoryFilters> {
  pending: T
  applied: T
  searchPlaceholder: string
  onChange: (next: T) => void
  onApply: () => void
  onReset: () => void
  /** A history's own choices, between the date range and the search box. */
  children?: React.ReactNode
}

/** The filter row of a history modal: date range and search. Nothing filters until Apply filter; Reset clears all. */
export function HistoryToolbar<T extends HistoryFilters>({ pending, applied, searchPlaceholder, onChange, onApply, onReset, children }: HistoryToolbarProps<T>) {
  const dirty = JSON.stringify(pending) !== JSON.stringify(applied)
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListDateFilter value={pending.dateRange} onApply={(dateRange) => onChange({ ...pending, dateRange })} />
      {children}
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
