'use client'

import React from 'react'
import { KpiCard } from '@/design-system/kpi'
import type { ReconciliationTotals } from '@/services/api/inventoryReconciliation.api'
import { orders } from './cells'

const CARDS: Array<{ title: string; key: keyof ReconciliationTotals; countKey?: keyof ReconciliationTotals }> = [
  { title: 'Orders (units)', key: 'orders' },
  { title: 'Expected Out', key: 'expected' },
  { title: 'Scanned', key: 'scanned', countKey: 'scannedOrders' },
  { title: 'Pending Scan', key: 'pending', countKey: 'pendingOrders' },
  { title: 'Refund', key: 'refunded' },
  { title: 'Return Received', key: 'returned' },
  { title: 'Difference', key: 'difference' },
]

/** The table's figures over every matching SKU. */
export const ReconciliationSummary: React.FC<{ totals?: ReconciliationTotals }> = ({ totals }) => (
  <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
    {CARDS.map(({ title, key, countKey }) => {
      const value = totals?.[key]
      return (
        <KpiCard
          key={key}
          title={title}
          value={value == null ? '—' : value.toLocaleString('en-CA')}
          subtitle={countKey && totals ? orders(totals[countKey] ?? 0) : undefined}
          className={key === 'difference' && value ? '[&_.text-metric]:text-danger-600' : undefined}
        />
      )
    })}
  </div>
)
