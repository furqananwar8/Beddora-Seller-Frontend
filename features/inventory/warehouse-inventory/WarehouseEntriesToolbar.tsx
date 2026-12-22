'use client'

import React from 'react'
import { HistoryToolbar, type HistoryFilters } from '@/components/history-toolbar/HistoryToolbar'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import type { WarehouseEntryChoice } from '@/services/api/warehouseInventory.api'
import { ANY_DATE } from '@/utils/dateRangeFilter'

export interface EntryFilters extends HistoryFilters {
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

/** Date range, search and (our warehouse) the All / Received / Short choice. */
export const WarehouseEntriesToolbar: React.FC<WarehouseEntriesToolbarProps> = ({ withEntryChoice, ...props }) => (
  <HistoryToolbar {...props}>
    {withEntryChoice && (
      <SegmentedToggle
        ariaLabel="Show"
        options={[{ value: 'all', label: 'All' }, { value: 'received', label: 'Received' }, { value: 'short', label: 'Short' }]}
        value={props.pending.entry}
        onChange={(entry) => props.onChange({ ...props.pending, entry })}
      />
    )}
  </HistoryToolbar>
)
