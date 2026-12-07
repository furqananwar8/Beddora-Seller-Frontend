'use client'

import React, { useMemo, useState } from 'react'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { PricingLine } from './useAmazonPricing'

const average = (values: Array<number | null>): number | null => {
  const known = values.filter((value): value is number => value !== null && Number.isFinite(value))
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null
}
const sum = (values: Array<number | null>): number | null => {
  const known = values.filter((value): value is number => value !== null && Number.isFinite(value))
  return known.length ? known.reduce((total, value) => total + value, 0) : null
}

/**
 * Pick a parent and see its listings combined: the averages and totals of the profit fields, worked from the rows as the
 * table has them (edits included), so pricing can be judged per family instead of per SKU.
 */
export const ParentProfitSummary: React.FC<{ lines: PricingLine[]; currency: string }> = ({ lines, currency }) => {
  const [parent, setParent] = useState<string | null>(null)
  const parents = useMemo(() => [...new Set(lines.flatMap((line) => (line.row.parentSku ? [line.row.parentSku] : [])))].sort(), [lines])
  const family = useMemo(() => lines.filter((line) => parent && line.row.parentSku === parent), [lines, parent])

  const money = (value: number | null) => (value === null ? '—' : formatCurrency(value, currency))
  const profit = sum(family.map((line) => line.result.realizedNetProfit))
  const margin = average(family.map((line) => line.result.realizedNetMargin))
  const stats: Array<{ label: string; value: string; tone?: string }> = [
    { label: '# of SKUs', value: String(family.length) },
    { label: 'Avg selling price', value: money(average(family.map((line) => line.values.sellingPrice))) },
    { label: 'Avg landed cost', value: money(average(family.map((line) => line.values.landedCost))) },
    { label: 'Avg Amazon fee', value: money(average(family.map((line) => line.result.totalAmazonFee))) },
    { label: 'Avg total cost', value: money(average(family.map((line) => line.result.totalCost))) },
    { label: 'Total realized net profit', value: money(profit), tone: profit === null ? undefined : profit >= 0 ? 'text-success-600' : 'text-danger-600' },
    { label: 'Avg realized net margin', value: margin === null ? '—' : `${(margin * 100).toFixed(2)}%`, tone: margin === null ? undefined : margin >= 0 ? 'text-success-600' : 'text-danger-600' },
    { label: 'Avg adj. break-even price', value: money(average(family.map((line) => line.result.adjustedBreakEvenPrice))) },
  ]

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold text-text-primary">Profit calculator by parent</h2>
        <div className="w-full max-w-sm">
          <SearchableSelect<string>
            options={parents}
            value={parent}
            onChange={setParent}
            getKey={(value) => value}
            getLabel={(value) => value}
            placeholder="Select a parent"
            searchPlaceholder="Search parents..."
            emptyText="No parent found."
            searchable
          />
        </div>
        {parent && (
          <button type="button" onClick={() => setParent(null)} className="text-xs font-medium text-primary-600 hover:underline">
            Clear
          </button>
        )}
      </div>
      {parent ? (
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border border-border px-2 py-2 text-center">
              <dt className="text-xs text-text-muted">{stat.label}</dt>
              <dd className={cn('mt-1 text-sm font-semibold tabular-nums', stat.tone)}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-2 text-xs text-text-muted">Pick a parent to see all of its listings combined.</p>
      )}
    </div>
  )
}
