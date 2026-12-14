'use client'

import React from 'react'
import { Modal } from '@/design-system/modals'
import { cn } from '@/utils/cn'
import type { ChannelOrderListItem, SkuQuantity } from '../types'
import { shortDateTime, skuQty } from '../shippingMeta'

type Line = ChannelOrderListItem['lines'][number]

const warehouseHref = (sku: string) => `/dashboard/inventory/warehouse-inventory?${new URLSearchParams({ search: sku })}`

const SkuList: React.FC<{ title: string; skus: SkuQuantity[]; tone?: 'success' }> = ({ title, skus, tone }) => (
  <div className="rounded-lg border border-border p-3">
    <p className="mb-2 text-xs font-medium text-text-muted">{title}</p>
    <ul className="space-y-1">
      {skus.map((item) => (
        <li key={item.sku}>
          <a href={warehouseHref(item.sku)} target="_blank" rel="noopener noreferrer" className={cn('font-mono text-xs hover:underline', tone === 'success' ? 'text-success-700' : 'text-text-secondary')}>
            {skuQty(item)}
          </a>
        </li>
      ))}
    </ul>
  </div>
)

const NODE = 'rounded-md border px-2 py-1.5 text-center font-mono text-[11px] break-all'

/** The channel SKU on the left, its internal SKUs on the right with the units each channel unit uses; the scanned ones are green. Long SKUs wrap instead of being cut. */
const MappingGraph: React.FC<{ channelSku: string; skus: SkuQuantity[]; scanned: Set<string> }> = ({ channelSku, skus, scanned }) => (
  <div className="flex items-center gap-3" role="img" aria-label={`${channelSku} is mapped to ${skus.map(skuQty).join(', ')}`}>
    <div className={cn(NODE, 'w-2/5 shrink-0 border-border bg-secondary-50 text-text-primary')}>{channelSku}</div>
    <ul className="flex-1 space-y-1.5">
      {skus.map((item) => {
        const hit = scanned.has(item.sku)
        return (
          <li key={item.sku} className="flex items-center gap-2">
            <span className={cn('h-px w-4 shrink-0', hit ? 'bg-success-600' : 'bg-border-strong')} />
            <span className="shrink-0 text-[10px] text-text-muted">×{item.quantity}</span>
            <span className={cn(NODE, 'flex-1', hit ? 'border-success-600 bg-success-50 text-success-700' : 'border-border bg-secondary-50 text-text-primary')}>{item.sku}</span>
          </li>
        )
      })}
    </ul>
  </div>
)

/** A line's mapping: side by side the mapping and what was scanned out of it (with the date the mapping was captured), and the mapping drawn below. */
export const MappingSnapshotDialog: React.FC<{ isOpen: boolean; onClose: () => void; line: Line }> = ({ isOpen, onClose, line }) => {
  const mapped = line.mappedSkus ?? []
  const scanned = line.scannedSkus ?? []
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Mapped SKUs" size="lg" closeOnBackdropClick closeOnEscape>
      <div className="space-y-4 text-left">
        {line.mappingCapturedAt && <p className="text-xs text-text-muted">Mapping saved when scanning closed: {shortDateTime(line.mappingCapturedAt)}</p>}
        <div className={cn('grid gap-3', scanned.length ? 'sm:grid-cols-2' : 'grid-cols-1')}>
          <SkuList title={scanned.length ? 'Mapping at that time' : 'Current mapping'} skus={mapped} />
          {scanned.length > 0 && <SkuList title="Scanned out" skus={scanned} tone="success" />}
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-medium text-text-muted">Channel SKU and its binding</p>
          <MappingGraph channelSku={line.sku} skus={mapped} scanned={new Set(scanned.map((item) => item.sku))} />
        </div>
      </div>
    </Modal>
  )
}
