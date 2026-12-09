import React from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import type { ImportOrder, LineStatus, OrderStatus } from './types'

const ORDER_TONE: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  ready: { label: 'Ready', tone: 'success' },
  blocked: { label: 'Blocked', tone: 'danger' },
  duplicate: { label: 'Already imported', tone: 'neutral' },
  created: { label: 'Created', tone: 'success' },
}
const LINE_TONE: Record<LineStatus, { label: string; tone: StatusTone }> = {
  matched: { label: 'Mapped', tone: 'success' },
  missing: { label: 'Missing', tone: 'danger' },
  'unknown-internal': { label: 'Not in catalogue', tone: 'warning' },
  'qty-mismatch': { label: 'Qty differs', tone: 'warning' },
  unmapped: { label: 'Map later', tone: 'warning' },
}

/** What will be written, order by order: ship-to, and every line with the internal SKU it is bound to. */
export const ImportReview: React.FC<{ orders: ImportOrder[] }> = ({ orders }) => (
  <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
    {orders.map((order, index) => {
      const badge = ORDER_TONE[order.status]
      return (
        <article key={`${order.orderId}-${index}`} className="rounded-lg border border-border bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-text-primary">{order.orderId || 'Order number not found'}</h3>
              <p className="truncate text-xs text-text-muted">
                {order.shipTo.name} · {order.shipTo.address1}, {order.shipTo.city} {order.shipTo.province} {order.shipTo.postalCode}
                {order.orderDate && ` · ${new Date(order.orderDate).toLocaleDateString()}`}
              </p>
            </div>
            <StatusBadge label={badge.label} tone={badge.tone} />
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-text-muted">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Qty</th>
                  <th className="px-3 py-1.5 font-medium">Product (slip)</th>
                  <th className="px-3 py-1.5 font-medium">UPC</th>
                  <th className="px-3 py-1.5 font-medium">Platform SKU</th>
                  <th className="px-3 py-1.5 font-medium">Internal SKU</th>
                  <th className="px-3 py-1.5 font-medium">Mapping</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line, lineIndex) => (
                  <tr key={lineIndex} className="border-t border-border-subtle align-top">
                    <td className="px-3 py-1.5">{line.quantity}</td>
                    <td className="max-w-[320px] truncate px-3 py-1.5" title={line.productName}>
                      {line.productName}
                    </td>
                    <td className="px-3 py-1.5">{line.upc ?? '—'}</td>
                    <td className="px-3 py-1.5">{line.platformSku ?? '—'}</td>
                    <td className="px-3 py-1.5">{line.internalSku ?? '—'}</td>
                    <td className="px-3 py-1.5">
                      <StatusBadge label={LINE_TONE[line.status].label} tone={LINE_TONE[line.status].tone} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {order.reasons.length > 0 && <p className="border-t border-border px-3 py-1.5 text-xs text-danger-700">{order.reasons.join(' · ')}</p>}
          {order.warnings?.length > 0 && <p className="border-t border-border px-3 py-1.5 text-xs text-warning-700">{order.warnings.join(' · ')}</p>}
        </article>
      )
    })}
  </div>
)
