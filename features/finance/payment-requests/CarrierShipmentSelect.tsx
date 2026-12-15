'use client'

import React, { useState } from 'react'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { useGetCarrierShipmentsQuery, type CarrierShipment, type ShipmentChannel } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'

interface CarrierShipmentSelectProps {
  id?: string
  /** The carrier being paid; the shipments booked with it at the carrier step are offered. */
  partnerId: number | null
  value: CarrierShipment[]
  onChange: (shipments: CarrierShipment[]) => void
  error?: string
}

const CHANNELS: Array<{ value: ShipmentChannel; label: string; hint: string }> = [
  { value: 'AMAZON_FBA', label: 'FBA', hint: 'Amazon' },
  { value: 'WALMART_WFS', label: 'WFS', hint: 'Walmart' },
]

const labelOf = (shipment: CarrierShipment) => (shipment.name ? `${shipment.reference} · ${shipment.name}` : shipment.reference)

/**
 * "Shipment No": one or more of the carrier's shipments, which one invoice may cover together. The request's amount is not split per
 * shipment, so it pays one channel only: FBA (the default) or WFS picks which shipments are offered, and switching drops the picked ones.
 */
export const CarrierShipmentSelect: React.FC<CarrierShipmentSelectProps> = ({ id, partnerId, value, onChange, error }) => {
  // Whatever is already picked (a saved request, or one opened from a shipment) decides the channel; otherwise FBA until the user picks WFS
  const [picked, setPicked] = useState<ShipmentChannel>('AMAZON_FBA')
  const channel = value[0]?.channel ?? picked
  const { data = [], isFetching } = useGetCarrierShipmentsQuery({ partnerId: partnerId ?? 0, channel }, { skip: !partnerId })
  const pick = (next: ShipmentChannel) => {
    if (next === channel) return
    setPicked(next)
    onChange([])
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Shipment channel" className="grid max-w-xs grid-cols-2 gap-2">
        {CHANNELS.map((option) => {
          const checked = channel === option.value
          return (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer flex-col rounded-lg border px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary-200',
                checked ? 'border-primary-600 bg-primary-600 text-white' : 'border-border bg-surface text-text-primary hover:bg-secondary-50',
                !partnerId && 'cursor-not-allowed opacity-60'
              )}
            >
              <input type="radio" name={`${id ?? 'shipments'}-channel`} value={option.value} checked={checked} disabled={!partnerId} onChange={() => pick(option.value)} className="sr-only" />
              <span className="font-medium">{option.label}</span>
              <span className={cn('text-xs', checked ? 'text-white/85' : 'text-text-muted')}>{option.hint}</span>
            </label>
          )
        })}
      </div>
      <SearchableSelect<CarrierShipment>
        id={id}
        multiple
        value={value}
        onChange={onChange}
        options={data}
        getKey={(shipment) => shipment.id}
        getLabel={labelOf}
        renderOption={(shipment) => (
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">{labelOf(shipment)}</span>
            <span className="shrink-0 text-xs text-text-muted">{shipment.marketplace}</span>
          </span>
        )}
        renderValue={(picked) => picked.map((shipment) => shipment.reference).join(', ')}
        loading={isFetching}
        placeholder={partnerId ? 'Select shipments' : 'Pick the partner first'}
        searchPlaceholder="Shipment no. or name"
        emptyText={`No ${channel === 'AMAZON_FBA' ? 'FBA' : 'WFS'} shipments were booked with this carrier. Pick it as the carrier at the shipment’s carrier step first.`}
        error={error}
        disabled={!partnerId}
      />
    </div>
  )
}
