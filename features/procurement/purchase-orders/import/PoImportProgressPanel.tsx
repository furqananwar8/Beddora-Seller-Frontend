'use client'

import React from 'react'
import type { PoImport } from '@/services/api/procurement.api'

const COUNTERS = [
  { key: 'createdOrders', label: 'Created', tone: 'text-success-700' },
  { key: 'updatedOrders', label: 'Updated', tone: 'text-primary-700' },
  { key: 'skippedOrders', label: 'Skipped', tone: 'text-warning-700' },
  { key: 'failedOrders', label: 'Failed', tone: 'text-danger-700' },
] as const

/** A running import: the bar and counters follow the server, so a reopened window shows where it really is. */
export const PoImportProgressPanel: React.FC<{ item: PoImport }> = ({ item }) => (
  <div className="space-y-3 rounded-lg border border-border p-4">
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate font-medium text-text-primary">{item.fileName}</span>
      <span className="shrink-0 font-semibold text-text-primary" aria-live="polite">
        {item.percent}%
      </span>
    </div>
    <div className="h-2.5 overflow-hidden rounded-full bg-secondary-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.percent} aria-label="Purchase order import progress">
      <div className="h-full rounded-full bg-primary-600 transition-all duration-300" style={{ width: `${item.percent}%` }} />
    </div>
    <p className="text-sm text-text-secondary">{item.status === 'QUEUED' ? 'Waiting to start…' : `${item.processedOrders} of ${item.totalOrders} purchase orders processed`}</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {COUNTERS.map(({ key, label, tone }) => (
        <div key={key} className="rounded-lg bg-secondary-50 p-2.5">
          <div className={`text-lg font-semibold tabular-nums ${tone}`}>{item[key]}</div>
          <div className="text-xs text-text-muted">{label}</div>
        </div>
      ))}
    </div>
    <p className="text-xs text-text-muted">You can close this window or leave the page; the import keeps running and you will be notified when it is done.</p>
  </div>
)
