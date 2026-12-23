import React from 'react'
import { format, parseISO } from 'date-fns'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { OrderEntryKind, ReconciliationRow, ReconciliationTotals } from '@/services/api/inventoryReconciliation.api'
import { cn } from '@/utils/cn'
import { ChannelPill, Difference, LinkValue, MappedChips, num } from './cells'
import type { DayRange } from './OrderEntriesModal'

/** Days listed one by one; anything older is folded into one line. */
const LISTED_DAYS = 5

const HEADINGS = ['Order date', 'Orders', 'Expected Out', 'Scanned', 'Pending Scan', 'Refund', 'Return Received', 'Settled', 'Difference']

type Figure = 'orders' | 'expected' | 'scanned' | 'pending' | 'refunded' | 'returned' | 'difference'

/** A figure summed over days; unknown (null) on any day means unknown in total. */
const sum = (days: ReconciliationTotals[], key: Figure) => days.reduce<number | null>((total, day) => (total === null || day[key] === null ? null : total + day[key]!), 0)

const dayLabel = (day: string) => `${format(parseISO(day), 'MMM d')}${day === format(new Date(), 'yyyy-MM-dd') ? ' (today)' : ''}`

interface LineProps {
  label: string
  days: ReconciliationTotals[]
  onOrders: (kind: OrderEntryKind) => void
  onRefunds?: () => void
  className?: string
}

const Line: React.FC<LineProps> = ({ label, days, onOrders, onRefunds, className }) => (
  <TableRow className={className}>
    <TableCell className="whitespace-nowrap py-2 text-left">{label}</TableCell>
    <TableCell className="py-2">{num(sum(days, 'orders'))}</TableCell>
    <TableCell className="py-2">{num(sum(days, 'expected'))}</TableCell>
    <TableCell className="py-2">
      <LinkValue value={sum(days, 'scanned')} onClick={() => onOrders('scanned')} label="Show scanned orders" />
    </TableCell>
    <TableCell className="py-2">
      <LinkValue value={sum(days, 'pending')} onClick={() => onOrders('pending')} label="Show orders pending scan" />
    </TableCell>
    <TableCell className="py-2">
      <LinkValue value={sum(days, 'refunded')} onClick={onRefunds} label="Show refund history" />
    </TableCell>
    <TableCell className="py-2">{num(sum(days, 'returned'))}</TableCell>
    <TableCell className="py-2 text-text-muted" title="Platform settlements are not recorded yet">
      —
    </TableCell>
    <TableCell className="py-2">
      <Difference value={sum(days, 'difference')} />
    </TableCell>
  </TableRow>
)

interface DayBreakdownProps {
  row: ReconciliationRow
  channelLabel: string
  onOpenStock: (mapped: ReconciliationRow['mapped'][number]) => void
  onOpenRefunds: () => void
  onOpenOrders: (kind: OrderEntryKind, days?: DayRange) => void
}

/** One row's figures by order date: scans and returns count against the day of the original order. */
export const DayBreakdown: React.FC<DayBreakdownProps> = ({ row, channelLabel, onOpenStock, onOpenRefunds, onOpenOrders }) => {
  const newestFirst = [...row.days].sort((a, b) => b.day.localeCompare(a.day))
  const earlier = newestFirst.slice(LISTED_DAYS)
  const [expected, scanned, pending, refunded, returned] = (['expected', 'scanned', 'pending', 'refunded', 'returned'] as const).map((key) => sum(row.days, key))
  const scanPart = expected === null ? null : scanned! + pending! - expected
  const returnPart = refunded === null ? null : returned! - refunded

  return (
    // Sticky and as wide as the scroll container, so it stays in view while the main table scrolls sideways
    <div className="sticky left-0 w-full max-w-[100cqi] p-3">
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <span className="font-mono text-xs font-semibold">{row.sku}</span>
          <ChannelPill channel={row.channel} label={channelLabel} />
          <span className="text-text-muted" aria-hidden>
            →
          </span>
          <MappedChips mapped={row.mapped} onOpenStock={onOpenStock} />
        </div>
        <Table className="min-w-full text-center" wrapperClassName="overflow-visible">
          <TableHeader className="bg-secondary-50 text-xs text-text-muted">
            <TableRow>
              {HEADINGS.map((heading, index) => (
                <TableHead key={heading} className={cn('whitespace-nowrap py-2 normal-case', index === 0 ? 'text-left' : 'text-center')}>
                  {heading}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {newestFirst.slice(0, LISTED_DAYS).map((day) => (
              <Line key={day.day} label={dayLabel(day.day)} days={[day]} onOrders={(kind) => onOpenOrders(kind, { dayFrom: day.day, dayTo: day.day })} />
            ))}
            {earlier.length > 0 && <Line label={`${earlier.length} earlier ${earlier.length === 1 ? 'day' : 'days'}`} days={earlier} onOrders={(kind) => onOpenOrders(kind, { dayFrom: earlier[earlier.length - 1].day, dayTo: earlier[0].day })} />}
          </TableBody>
          <TableFooter className="bg-secondary-50 font-semibold">
            <Line label="Range total" days={row.days} onOrders={(kind) => onOpenOrders(kind)} onRefunds={onOpenRefunds} />
          </TableFooter>
        </Table>
        <div className="flex flex-wrap justify-between gap-2 border-t border-border px-3 py-2 text-xs text-text-muted">
          <span>Difference split for the range:</span>
          <span>
            <b>Scan part</b> (Scanned + Pending − Expected Out): {scanPart ?? '—'} · <b>Return part</b> (Return Received − Refund): {returnPart ?? '—'}
          </span>
        </div>
      </div>
    </div>
  )
}
