'use client'

import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { ColumnResizeHandle, frozenColumns } from '@/components/column-resize-handle/ColumnResizeHandle'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow } from '@/design-system/tables'
import type { OrderEntryKind, ReconciliationRow, ReconciliationTotals } from '@/services/api/inventoryReconciliation.api'
import { cn } from '@/utils/cn'
import { ChannelPill, Difference, LinkValue, MappedChips, num, orders } from './cells'
import { DayBreakdown } from './DayBreakdown'
import type { DayRange } from './OrderEntriesModal'

/** Pending orders older than this many days are shown in red. */
const OLD_PENDING_DAYS = 2

/** SKU and Channel stay in view while the figures scroll sideways. */
const FROZEN_WIDTHS = [256, 130] as const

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

interface Actions {
  channelLabel: (id: string) => string
  onOpenRefunds: (row: ReconciliationRow) => void
  onOpenOrders: (row: ReconciliationRow, kind: OrderEntryKind, days?: DayRange) => void
  onOpenStock: (mapped: ReconciliationRow['mapped'][number]) => void
}

interface TotalsCellsProps {
  totals: ReconciliationTotals
  mapped: React.ReactNode
  oldestPendingDays?: number | null
  onRefunds?: () => void
  onOrders: (kind: OrderEntryKind) => void
}

/** The figures shared by a row and each of its days. */
const TotalsCells: React.FC<TotalsCellsProps> = ({ totals, mapped, oldestPendingDays, onRefunds, onOrders }) => (
  <>
    <TableCell className="text-center">{num(totals.orders)}</TableCell>
    <TableCell>{mapped}</TableCell>
    <TableCell className="text-center">{num(totals.expected)}</TableCell>
    <TableCell className="text-center">
      <LinkValue value={totals.scanned} onClick={() => onOrders('scanned')} label="Show scanned orders" />
      {totals.scannedOrders > 0 && <div className="text-xs text-text-muted">{orders(totals.scannedOrders)}</div>}
    </TableCell>
    <TableCell className="text-center">
      {totals.pending > 0 ? (
        <>
          <button
            type="button"
            onClick={() => onOrders('pending')}
            aria-label="Show orders pending scan"
            className={cn('rounded-full px-2 py-0.5 text-xs font-semibold underline decoration-dotted underline-offset-4', (oldestPendingDays ?? 0) > OLD_PENDING_DAYS ? 'bg-danger-50 text-danger-700' : 'bg-warning-100 text-warning-700')}
          >
            {totals.pending.toLocaleString('en-CA')}
          </button>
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

type Frozen = ReturnType<typeof frozenColumns>

const Row: React.FC<Actions & { row: ReconciliationRow; frozen: Frozen }> = ({ row, frozen, channelLabel, onOpenRefunds, onOpenStock, onOpenOrders }) => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <TableRow>
        <TableCell {...frozen.cell(0)}>
          {/* w-0 + min-w-full: a long SKU wraps instead of widening the frozen column */}
          <div className="flex w-0 min-w-full items-center gap-1">
            <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex min-w-0 items-center gap-1.5 break-all text-left font-mono text-xs font-semibold" title={row.productName ?? undefined}>
              <ChevronRight className={cn('h-4 w-4 shrink-0 text-text-muted transition-transform', open && 'rotate-90')} aria-hidden />
              {row.sku}
            </button>
            <CopyButton value={row.sku} label="SKU" />
            {row.countries?.length > 0 && (
              <span role="img" aria-label={`Marketplace: ${row.countries.join(', ')}`} title={`Marketplace: ${row.countries.join(', ')}`} className="ml-auto flex shrink-0 gap-1 self-start">
                {row.countries.map((country) => (
                  <MarketplaceFlag key={country} marketplace={country} />
                ))}
              </span>
            )}
          </div>
        </TableCell>
        <TableCell {...frozen.cell(1)} className={cn('text-center', frozen.cell(1).className)}>
          <ChannelPill channel={row.channel} label={channelLabel(row.channel)} />
        </TableCell>
        <TotalsCells
          totals={row}
          oldestPendingDays={row.oldestPendingDays}
          onRefunds={() => onOpenRefunds(row)}
          onOrders={(kind) => onOpenOrders(row, kind)}
          mapped={<MappedChips mapped={row.mapped} onOpenStock={onOpenStock} />}
        />
      </TableRow>
      {open && (
        <TableRow>
          <TableCell colSpan={HEADINGS.length} className="bg-secondary-50 p-0">
            <DayBreakdown row={row} channelLabel={channelLabel(row.channel)} onOpenStock={onOpenStock} onOpenRefunds={() => onOpenRefunds(row)} onOpenOrders={(kind, days) => onOpenOrders(row, kind, days)} />
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

interface ReconciliationTableProps extends Actions {
  rows: ReconciliationRow[]
  isLoading: boolean
  error?: string
}

export const ReconciliationTable: React.FC<ReconciliationTableProps> = ({ rows, isLoading, error, ...actions }) => {
  // Drag the handle on the Channel header to widen or narrow both frozen columns
  const { frozen, resize } = useFrozenColumns(FROZEN_WIDTHS, 'inventory-reconciliation-frozen-width')
  return (
    <Table className="min-w-full" wrapperClassName="overflow-visible">
      <TableHeader className="sticky top-0 z-30 bg-surface shadow-sm">
        <TableRow>
          {HEADINGS.map(([title, hint], index) => {
            const pinned = index < FROZEN_WIDTHS.length ? frozen.head(index) : undefined
            return (
              <TableHead key={title} style={pinned?.style} className={pinned?.className}>
                {title}
                {hint && <div className="text-[11px] font-normal text-text-muted">{hint}</div>}
                {index === FROZEN_WIDTHS.length - 1 && <ColumnResizeHandle resize={resize} column="SKU" prominent />}
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading || error || rows.length === 0 ? (
          <TableStatusRow colSpan={HEADINGS.length} loading={isLoading} tone={error ? 'danger' : 'muted'}>
            {error ?? 'No orders match these filters.'}
          </TableStatusRow>
        ) : (
          rows.map((row) => <Row key={`${row.channel}|${row.sku}`} row={row} frozen={frozen} {...actions} />)
        )}
      </TableBody>
    </Table>
  )
}
