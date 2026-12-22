'use client'

import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow } from '@/design-system/tables'
import type { ReconciliationRow, ReconciliationTotals } from '@/services/api/inventoryReconciliation.api'
import { cn } from '@/utils/cn'

/** Pending orders older than this many days are shown in red. */
const OLD_PENDING_DAYS = 2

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

const HEADINGS = [
  ['SKU', 'Channel SKU'],
  ['Channel'],
  ['Orders', 'units'],
  ['Mapped SKU'],
  ['Expected Out', 'units'],
  ['Scanned', 'units'],
  ['Pending Scan', 'units'],
  ['Refund', 'units'],
  ['Return Received', 'back in stock'],
  ['Settled', 'not received'],
  ['Difference', '0 = OK'],
] as const

const num = (value: number | null) => (value === null ? '—' : <span className={cn(value === 0 && 'text-text-muted')}>{value.toLocaleString('en-CA')}</span>)
const orders = (count: number) => `${count.toLocaleString('en-CA')} ${count === 1 ? 'order' : 'orders'}`

const Difference: React.FC<{ value: number | null }> = ({ value }) =>
  value === null ? (
    <span className="text-text-muted">—</span>
  ) : (
    <span
      className={cn(
        'inline-flex h-6 min-w-[3rem] items-center justify-center rounded-md px-2 text-xs font-bold tabular-nums',
        value === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200'
      )}
    >
      {value === 0 ? '✓ 0' : value > 0 ? `+${value.toLocaleString('en-CA')}` : `−${Math.abs(value).toLocaleString('en-CA')}`}
    </span>
  )

const LinkValue: React.FC<{ value: number | null; onClick?: () => void; label: string }> = ({ value, onClick, label }) =>
  value && onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className="font-semibold tabular-nums underline decoration-dotted underline-offset-4">
      {value.toLocaleString('en-CA')}
    </button>
  ) : (
    <>{num(value)}</>
  )

interface Actions {
  channelLabel: (id: string) => string
  onOpenRefunds: (row: ReconciliationRow) => void
  onOpenStock: (mapped: ReconciliationRow['mapped'][number]) => void
}

interface TotalsCellsProps {
  totals: ReconciliationTotals
  mapped: React.ReactNode
  oldestPendingDays?: number | null
  onRefunds?: () => void
  onStock?: () => void
}

/** The figures shared by a row and each of its days. */
const TotalsCells: React.FC<TotalsCellsProps> = ({ totals, mapped, oldestPendingDays, onRefunds, onStock }) => (
  <>
    <TableCell className="text-center">{num(totals.orders)}</TableCell>
    <TableCell>{mapped}</TableCell>
    <TableCell className="text-center">{num(totals.expected)}</TableCell>
    <TableCell className="text-center">
      <LinkValue value={totals.scanned} onClick={onStock} label="Show warehouse history" />
      {totals.scannedOrders > 0 && <div className="text-xs text-text-muted">{orders(totals.scannedOrders)}</div>}
    </TableCell>
    <TableCell className="text-center">
      {totals.pending > 0 ? (
        <>
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', (oldestPendingDays ?? 0) > OLD_PENDING_DAYS ? 'bg-danger-50 text-danger-700' : 'bg-warning-100 text-warning-700')}>
            {totals.pending.toLocaleString('en-CA')}
          </span>
          <div className="text-xs text-text-muted">
            {orders(totals.pendingOrders)}
            {oldestPendingDays != null && ` · oldest ${oldestPendingDays === 0 ? 'today' : `${oldestPendingDays}d`}`}
          </div>
        </>
      ) : (
        num(0)
      )}
    </TableCell>
    <TableCell className="text-center">
      <LinkValue value={totals.refunded} onClick={onRefunds} label="Show refund history" />
    </TableCell>
    <TableCell className="text-center">{num(totals.returned)}</TableCell>
    <TableCell className="text-center text-text-muted" title="Platform settlements are not recorded yet">
      —
    </TableCell>
    <TableCell className="text-center">
      <Difference value={totals.difference} />
    </TableCell>
  </>
)

const Row: React.FC<Actions & { row: ReconciliationRow }> = ({ row, channelLabel, onOpenRefunds, onOpenStock }) => {
  const [open, setOpen] = useState(false)
  const first = row.mapped[0]
  return (
    <>
      <TableRow>
        <TableCell>
          <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex items-center gap-1.5 text-left font-mono text-xs font-semibold" title={row.productName ?? undefined}>
            <ChevronRight className={cn('h-4 w-4 shrink-0 text-text-muted transition-transform', open && 'rotate-90')} aria-hidden />
            {row.sku}
          </button>
        </TableCell>
        <TableCell className="text-center">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold">
            <span className={cn('h-2 w-2 rounded-full', CHANNEL_DOT[row.channel] ?? 'bg-gray-400')} aria-hidden />
            {channelLabel(row.channel)}
          </span>
        </TableCell>
        <TotalsCells
          totals={row}
          oldestPendingDays={row.oldestPendingDays}
          onRefunds={() => onOpenRefunds(row)}
          onStock={first && (() => onOpenStock(first))}
          mapped={
            row.mapped.length ? (
              <div className="flex flex-col items-start gap-1">
                {row.mapped.map((mapped) => (
                  <button key={mapped.productId} type="button" onClick={() => onOpenStock(mapped)} title="Show warehouse history" className="whitespace-nowrap rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-800 hover:underline">
                    {mapped.sku}
                  </button>
                ))}
              </div>
            ) : (
              <span className="rounded-full bg-danger-50 px-2 py-0.5 text-xs font-semibold text-danger-700">Unmapped</span>
            )
          }
        />
      </TableRow>
      {open &&
        row.days.map((day) => (
          <TableRow key={day.day} className="bg-secondary-50">
            <TableCell colSpan={2} className="pl-10 text-xs text-text-muted">
              {day.day}
            </TableCell>
            <TotalsCells totals={day} mapped={null} />
          </TableRow>
        ))}
    </>
  )
}

interface ReconciliationTableProps extends Actions {
  rows: ReconciliationRow[]
  isLoading: boolean
  error?: string
}

export const ReconciliationTable: React.FC<ReconciliationTableProps> = ({ rows, isLoading, error, ...actions }) => (
  <Table wrapperClassName="overflow-visible">
    <TableHeader>
      <TableRow>
        {HEADINGS.map(([title, hint]) => (
          <TableHead key={title}>
            {title}
            {hint && <div className="text-[11px] font-normal text-text-muted">{hint}</div>}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
    <TableBody>
      {isLoading || error || rows.length === 0 ? (
        <TableStatusRow colSpan={HEADINGS.length} loading={isLoading} tone={error ? 'danger' : 'muted'}>
          {error ?? 'No orders match these filters.'}
        </TableStatusRow>
      ) : (
        rows.map((row) => <Row key={`${row.channel}|${row.sku}`} row={row} {...actions} />)
      )}
    </TableBody>
  </Table>
)
