import React from 'react'
import type { ReconciliationRow } from '@/services/api/inventoryReconciliation.api'
import { cn } from '@/utils/cn'

const CHANNEL_DOT: Record<string, string> = {
  amazon: 'bg-amber-500',
  walmart: 'bg-blue-600',
  temu: 'bg-orange-500',
  shopify: 'bg-lime-600',
  wayfair: 'bg-teal-600',
  bestbuy: 'bg-yellow-500',
  faire: 'bg-purple-500',
  walmart_retail: 'bg-sky-500',
  shein: 'bg-gray-900',
}

export const ChannelPill: React.FC<{ channel: string; label: string }> = ({ channel, label }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold">
    <span className={cn('h-2 w-2 rounded-full', CHANNEL_DOT[channel] ?? 'bg-gray-400')} aria-hidden />
    {label}
  </span>
)

export const MappedChips: React.FC<{ mapped: ReconciliationRow['mapped']; onOpenStock: (mapped: ReconciliationRow['mapped'][number]) => void }> = ({ mapped, onOpenStock }) =>
  mapped.length ? (
    <div className="flex flex-col items-start gap-1">
      {mapped.map((entry) => (
        <button key={entry.productId} type="button" onClick={() => onOpenStock(entry)} title="Show warehouse history" className="whitespace-nowrap rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-800 hover:underline">
          {entry.sku}
        </button>
      ))}
    </div>
  ) : (
    <span className="rounded-full bg-danger-50 px-2 py-0.5 text-xs font-semibold text-danger-700">Unmapped</span>
  )

export const num = (value: number | null) => (value === null ? '—' : <span className={cn(value === 0 && 'text-text-muted')}>{value.toLocaleString('en-CA')}</span>)
export const orders = (count: number) => `${count.toLocaleString('en-CA')} ${count === 1 ? 'order' : 'orders'}`

export const Difference: React.FC<{ value: number | null }> = ({ value }) =>
  value === null ? (
    <span className="text-text-muted">—</span>
  ) : (
    <span
      className={cn(
        'inline-flex h-6 min-w-[3rem] items-center justify-center rounded-md px-2 text-xs font-bold tabular-nums',
        value === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200'
      )}
    >
      {value === 0 ? '0' : value > 0 ? `+${value.toLocaleString('en-CA')}` : `−${Math.abs(value).toLocaleString('en-CA')}`}
    </span>
  )

export const LinkValue: React.FC<{ value: number | null; onClick?: () => void; label: string }> = ({ value, onClick, label }) =>
  value && onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className="font-semibold tabular-nums underline decoration-dotted underline-offset-4">
      {value.toLocaleString('en-CA')}
    </button>
  ) : (
    <>{num(value)}</>
  )

