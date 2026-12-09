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

const ROW = 34
const NODE_W = 170

/** The channel SKU on the left, its internal SKUs on the right with the units each channel unit uses; the scanned ones are green. Illustration only. */
const MappingGraph: React.FC<{ channelSku: string; skus: SkuQuantity[]; scanned: Set<string> }> = ({ channelSku, skus, scanned }) => {
  const height = Math.max(skus.length, 1) * ROW + 8
  const middle = height / 2
  return (
    <svg viewBox={`0 0 520 ${height}`} className="w-full" role="img" aria-label={`${channelSku} is mapped to ${skus.map(skuQty).join(', ')}`}>
      <rect x={0} y={middle - 14} width={NODE_W} height={28} rx={6} className="fill-secondary-50 stroke-border" />
      <text x={NODE_W / 2} y={middle + 4} textAnchor="middle" className="fill-text-primary font-mono text-[11px]">
        {channelSku.length > 22 ? `${channelSku.slice(0, 21)}…` : channelSku}
      </text>
      {skus.map((item, index) => {
        const y = 4 + index * ROW + ROW / 2
        const hit = scanned.has(item.sku)
        return (
          <g key={item.sku}>
            <path d={`M${NODE_W} ${middle} C ${NODE_W + 70} ${middle}, ${520 - NODE_W - 70} ${y}, ${520 - NODE_W} ${y}`} fill="none" className={hit ? 'stroke-success-600' : 'stroke-border-strong'} strokeWidth={1.5} />
            <text x={260} y={(middle + y) / 2 - 3} textAnchor="middle" className="fill-text-muted text-[10px]">
              ×{item.quantity}
            </text>
            <rect x={520 - NODE_W} y={y - 14} width={NODE_W} height={28} rx={6} className={hit ? 'fill-success-50 stroke-success-600' : 'fill-secondary-50 stroke-border'} />
            <text x={520 - NODE_W / 2} y={y + 4} textAnchor="middle" className={cn('font-mono text-[11px]', hit ? 'fill-success-700' : 'fill-text-primary')}>
              {item.sku.length > 22 ? `${item.sku.slice(0, 21)}…` : item.sku}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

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
