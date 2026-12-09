import React from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import type { ImportFile, ImportOrder } from './types'

const FILE_STATE: Record<ImportFile['state'], { label: string; tone: StatusTone }> = {
  waiting: { label: 'Waiting', tone: 'neutral' },
  reading: { label: 'Reading', tone: 'info' },
  done: { label: 'Read', tone: 'success' },
  error: { label: 'Could not read', tone: 'danger' },
}

/** Each uploaded file with where it is right now; the server pushes this while the documents are read. */
export const ReadingProgress: React.FC<{ files: ImportFile[] }> = ({ files }) => (
  <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-surface text-sm" aria-live="polite">
    {files.map((file) => (
      <li key={file.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="min-w-0 truncate font-medium text-text-primary">{file.name}</span>
        <span className="flex items-center gap-3 text-xs text-text-muted">
          {file.state === 'reading' && <span>{file.pagesRead} pages read</span>}
          {file.state === 'done' && <span>{file.pagesRead} pages · {file.orders} orders</span>}
          {file.error && <span className="text-danger-700">{file.error}</span>}
          <StatusBadge label={FILE_STATE[file.state].label} tone={FILE_STATE[file.state].tone} />
        </span>
      </li>
    ))}
  </ul>
)

/** What the documents held, one row per order, shown on the Upload step as soon as reading ends. */
export const OrdersReadTable: React.FC<{ orders: ImportOrder[] }> = ({ orders }) => (
  <div className="max-h-80 overflow-auto rounded-lg border border-border bg-surface">
    <table className="w-full text-left text-xs">
      <thead className="sticky top-0 bg-secondary-50 text-text-muted">
        <tr>
          <th className="px-3 py-1.5 font-medium">Order</th>
          <th className="px-3 py-1.5 font-medium">Date</th>
          <th className="px-3 py-1.5 font-medium">Ship to</th>
          <th className="px-3 py-1.5 font-medium">City</th>
          <th className="px-3 py-1.5 font-medium">Items</th>
          <th className="px-3 py-1.5 font-medium">Carrier</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order, index) => (
          <tr key={`${order.orderId}-${index}`} className="border-t border-border-subtle align-top">
            <td className="px-3 py-1.5 font-medium text-text-primary">{order.orderId || '—'}</td>
            <td className="whitespace-nowrap px-3 py-1.5">{order.orderDate ? new Date(order.orderDate).toLocaleDateString() : '—'}</td>
            <td className="px-3 py-1.5">{order.shipTo.name}</td>
            <td className="px-3 py-1.5">{order.shipTo.city}, {order.shipTo.province}</td>
            <td className="px-3 py-1.5">{order.lines.map((line) => `${line.quantity} × ${line.platformSku ?? line.upc ?? line.productName}`).join(', ')}</td>
            <td className="px-3 py-1.5">{order.shippingMethod ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
