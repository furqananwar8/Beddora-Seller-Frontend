'use client'

import React, { useMemo, useState } from 'react'
import { MultiSelectInput, type MultiSelectOption } from '@/components/multi-select-input/MultiSelectInput'
import { ProfitDashboardHeader } from '@/features/profit/dashboard/components/ProfitDashboardHeader'
import type { ChannelStockChannel, ChannelStockOption } from '@/services/api/channelStock.api'

export type ChannelStockFilterValues = {
  /** Empty = every channel. */
  channels: string[]
  /** Empty = every marketplace of the chosen channels. */
  marketplaces: string[]
  /** Empty = every fulfillment option of the chosen channels. */
  fulfillments: string[]
  search: string
}

export const DEFAULT_CHANNEL_STOCK_FILTERS: ChannelStockFilterValues = { channels: [], marketplaces: [], fulfillments: [], search: '' }

interface ChannelStockFiltersProps {
  channels: ChannelStockChannel[]
  draft: ChannelStockFilterValues
  onChange: <K extends keyof ChannelStockFilterValues>(key: K, value: ChannelStockFilterValues[K]) => void
  onApply: () => void
  pending: boolean
  disabled?: boolean
}

/** The same option offered by several channels (CA, FBA...) listed once. */
const uniqueOptions = (options: ChannelStockOption[]) => Array.from(new Map(options.map((option) => [option.id, option])).values())

/**
 * A multi-select where "nothing picked" means "all": every option shows ticked, and picking all of them again
 * stores the empty list, so the API gets no filter.
 */
function AllWhenEmptySelect({ title, options, value, onChange }: { title: string; options: MultiSelectOption[]; value: string[]; onChange: (value: string[]) => void }) {
  const allIds = options.map((option) => option.id)
  // "Clear all" stores [] (= any) but must show every box unticked until the user picks something
  const [cleared, setCleared] = useState(false)
  // A channel with nothing to pick (Shopify has no marketplace or fulfillment option) gets no empty dropdown
  if (options.length === 0) return null
  return (
    <MultiSelectInput
      title={title}
      options={options}
      value={value.length > 0 ? value : cleared ? [] : allIds}
      onChange={(next) => {
        setCleared(next.length === 0)
        onChange(next.length === allIds.length ? [] : next)
      }}
    />
  )
}

/** The Settlement Report's filter bar: search on the left, dropdowns and Apply Filters on the right. */
export const ChannelStockFilters: React.FC<ChannelStockFiltersProps> = ({ channels, draft, onChange, onApply, pending, disabled }) => {
  // Marketplace and fulfillment options are those of the chosen channels (all channels when none is chosen)
  const offeredBy = (ids: string[]) => (ids.length > 0 ? channels.filter((option) => ids.includes(option.id)) : channels)
  const marketplaces = useMemo(() => uniqueOptions(offeredBy(draft.channels).flatMap((channel) => channel.marketplaces)), [channels, draft.channels]) // eslint-disable-line react-hooks/exhaustive-deps
  const fulfillments = useMemo(() => uniqueOptions(offeredBy(draft.channels).flatMap((channel) => channel.fulfillments)), [channels, draft.channels]) // eslint-disable-line react-hooks/exhaustive-deps

  const selectChannels = (ids: string[]) => {
    onChange('channels', ids)
    // Picks that no chosen channel offers any more would filter everything out
    const keep = (picked: string[], offered: ChannelStockOption[]) => picked.filter((id) => offered.some((option) => option.id === id))
    onChange('marketplaces', keep(draft.marketplaces, uniqueOptions(offeredBy(ids).flatMap((channel) => channel.marketplaces))))
    onChange('fulfillments', keep(draft.fulfillments, uniqueOptions(offeredBy(ids).flatMap((channel) => channel.fulfillments))))
  }

  return (
    <ProfitDashboardHeader
      searchTerm={draft.search}
      onSearchChange={(value) => onChange('search', value)}
      searchPlaceholder="Search SKU, ASIN or product"
      searchWidth="w-[40%]"
      showDateRange={false}
      showMarketplace={false}
      showCurrency={false}
      extraFilters={
        <>
          <div className="min-w-[140px] shrink-0">
            <AllWhenEmptySelect title="Channel" options={channels} value={draft.channels} onChange={selectChannels} />
          </div>
          <div className="min-w-[180px] shrink-0">
            <AllWhenEmptySelect title="Marketplace" options={marketplaces} value={draft.marketplaces} onChange={(value) => onChange('marketplaces', value)} />
          </div>
          <div className="min-w-[160px] shrink-0">
            <AllWhenEmptySelect title="Fulfillment" options={fulfillments} value={draft.fulfillments} onChange={(value) => onChange('fulfillments', value)} />
          </div>
        </>
      }
      onFilter={onApply}
      filterPending={pending}
      disabled={disabled}
    />
  )
}
