import React from 'react'
import { TableCell } from '@/design-system/tables'
import { cn } from '@/utils/cn'
import type { HandoverLine } from '@/services/api/scanHandover.api'

/** A bare cell for the small tables inside an expanded row. */
const PlainCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({ className, ...props }) => <td className={cn('px-3 py-2', className)} {...props} />

const LINK = 'font-mono text-xs text-primary-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'

/** The order, opened on Shipping > Orders (new tab, so a selection here is kept). */
export const OrderLink: React.FC<{ orderId: string; className?: string }> = ({ orderId, className }) => (
  <a href={`/dashboard/shipping/orders?${new URLSearchParams({ tab: 'orders', search: orderId })}`} target="_blank" rel="noopener noreferrer" className={cn(LINK, className)}>
    {orderId}
  </a>
)

/** The channel SKU, opened on Channel Inventory (its listing and SKU mapping). */
export const SkuLink: React.FC<{ sku: string | null }> = ({ sku }) =>
  sku ? (
    <a href={`/dashboard/inventory/channel-inventory?${new URLSearchParams({ channel: 'temu', search: sku })}`} target="_blank" rel="noopener noreferrer" className={LINK}>
      {sku}
    </a>
  ) : (
    <span className="text-text-muted">—</span>
  )

/** An order's lines as two stacked columns that stay aligned: SKUs on the left, quantities on the right. */
export const LineCells: React.FC<{ lines: HandoverLine[]; plain?: boolean }> = ({ lines, plain }) => {
  const Cell = plain ? PlainCell : TableCell
  return (
  <>
    <Cell className="text-center align-middle">
      {lines.map((line, index) => (
        <div key={index} className="leading-5">
          <SkuLink sku={line.sku} />
        </div>
      ))}
    </Cell>
    <Cell className="text-center align-middle tabular-nums">
      {lines.map((line, index) => (
        <div key={index} className="text-xs leading-5">
          {line.quantity}
        </div>
      ))}
    </Cell>
  </>
  )
}

export const orderKey = (ref: { market: string; orderId: string }) => `${ref.market}|${ref.orderId}`
