'use client'

import React, { useMemo, useState } from 'react'
import { BarChart } from '@/design-system/charts'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { formatCompactMoney } from './money'
import { SectionCard } from './SectionCard'
import type { PoDashboardData } from './types'

type Grain = 'day' | 'week' | 'month'
const GRAINS: Array<{ value: Grain; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]
const CURRENCIES = [
  { value: 'CAD', label: 'CAD' },
  { value: 'USD', label: 'USD' },
]

/** The bucket a date falls under at this grain: the day itself, its Monday, or its month. */
function bucketOf(date: string, grain: Grain): string {
  if (grain === 'day') return date
  if (grain === 'month') return date.slice(0, 7)
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

export const ApprovalsByDateChart: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const [grain, setGrain] = useState<Grain>('day')
  const section = data['approvals-by-date']
  const rows = useMemo(() => {
    const buckets = new Map<string, number>()
    for (const { date, count } of section?.days ?? []) {
      const key = bucketOf(date, grain)
      buckets.set(key, (buckets.get(key) ?? 0) + count)
    }
    return [...buckets].map(([label, approved]) => ({ label: grain === 'day' ? label.slice(5) : label, approved }))
  }, [section, grain])
  const total = rows.reduce((sum, row) => sum + row.approved, 0)
  return (
    <SectionCard title="POs approved by date" subtitle={`${total} approved in the period`} data={section} actions={<SegmentedToggle<Grain> ariaLabel="Group by" value={grain} onChange={setGrain} options={GRAINS} />}>
      {() => <BarChart data={rows} xKey="label" yKeys={[{ key: 'approved', name: 'Approved', color: '#111827' }]} height={240} />}
    </SectionCard>
  )
}

export const PaymentsByMonthChart: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const [picked, setPicked] = useState<string | null>(null)
  const section = data['payments-by-month']
  // Until one is picked, show the currency that was paid more, so a USD-only history is not an empty CAD chart
  const paidIn = (code: string) => (section?.months ?? []).reduce((sum, row) => sum + (row.paid[code] ?? 0), 0)
  const currency = picked ?? (paidIn('USD') > paidIn('CAD') ? 'USD' : 'CAD')
  const rows = (section?.months ?? []).map((row) => ({ label: row.month, paid: row.paid[currency] ?? 0, requested: row.requested[currency] ?? 0 }))
  const paid = rows.reduce((sum, row) => sum + row.paid, 0)
  return (
    <SectionCard
      title="Payments processed by month"
      subtitle={`${formatCompactMoney(paid, currency)} paid · ${section?.requestCount ?? 0} payment requests · by payment date`}
      data={section}
      actions={<SegmentedToggle ariaLabel="Currency" value={currency} onChange={setPicked} options={CURRENCIES} />}
    >
      {() => <BarChart data={rows} xKey="label" yKeys={[{ key: 'requested', name: 'Requested', color: '#cbd5e1' }, { key: 'paid', name: 'Paid', color: '#111827' }]} height={240} />}
    </SectionCard>
  )
}
