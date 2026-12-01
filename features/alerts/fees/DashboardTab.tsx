'use client'

import React from 'react'
import Link from 'next/link'
import { format, parseISO } from 'date-fns'
import { FilterBar, FunnelIcon } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { Alert } from '@/design-system/alerts'
import { BarChart } from '@/design-system/charts'
import { KpiCard } from '@/design-system/kpi'
import { Spinner } from '@/design-system/loaders'
import { SectionCard } from '@/features/shipping/shared/Card'
import { useGetFeeSummaryQuery } from '@/services/api/feeAlerts.api'
import { cn } from '@/utils/cn'
import { changesLink, FEE_TYPE_META, feeAmount, OPEN_STATUSES } from './feeMeta'
import { DEFAULT_SCOPE, FeeScopeFields, scopeOf } from './FeeScopeFields'
import type { FeeSummary } from './types'

const Tile: React.FC<{ title: string; value: string; subtitle: string; href: string; tone?: 'action' | 'danger' }> = ({ title, value, subtitle, href, tone }) => (
  <Link href={href} className="block h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
    <KpiCard title={title} value={value} subtitle={subtitle} className={cn(tone === 'action' && 'border-warning-500 ring-1 ring-warning-500', tone === 'danger' && 'border-danger-300')} />
  </Link>
)

/** Cost per month, one line per currency: currencies are never added together. */
const impactText = (summary: FeeSummary) => (summary.impact.length ? summary.impact.map(({ currency, total }) => `-${feeAmount(total, currency).replace(/\.\d+$/, '')}`).join(' · ') : '—')

const Kpis: React.FC<{ summary: FeeSummary; scope: Record<string, string | undefined> }> = ({ summary, scope }) => {
  const open = { ...scope, statuses: OPEN_STATUSES.join(',') }
  const byType = (type: FeeSummary['byType'][number]['feeType']) => summary.byType.find((item) => item.feeType === type)
  const typeTile = (type: FeeSummary['byType'][number]['feeType']) => {
    const item = byType(type)
    return <Tile key={type} title={FEE_TYPE_META[type].label} value={String(item?.count ?? 0)} subtitle={item?.count ? `Avg +${item.averageIncrease.toFixed(2)} / unit` : 'No open increases'} href={changesLink({ ...open, feeTypes: type })} />
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Tile title="Open fee increases" value={`${summary.open.skus} SKUs`} subtitle="Status New or Investigating" href={changesLink(open)} tone={summary.open.skus ? 'action' : undefined} />
      <Tile title="Est. monthly impact" value={impactText(summary)} subtitle="Units sold last 30d × increase" href={changesLink(open)} tone={summary.impact.length ? 'danger' : undefined} />
      {typeTile('FBA_FULFILLMENT')}
      {typeTile('REFERRAL')}
      {typeTile('STORAGE')}
    </div>
  )
}

const TopImpactCard: React.FC<{ summary: FeeSummary }> = ({ summary }) => {
  const max = Math.max(1, ...summary.top.map((item) => item.monthlyImpact))
  return (
    <SectionCard title="Biggest monthly impact" subtitle="top 5 open SKUs">
      {summary.top.length === 0 ? (
        <p className="py-10 text-center text-sm text-text-muted">No open increases with sales behind them.</p>
      ) : (
        <ul className="space-y-3">
          {summary.top.map((item) => (
            <li key={item.id}>
              <Link href={changesLink({ search: item.sku, statuses: OPEN_STATUSES.join(',') })} className="flex items-center gap-3 text-sm hover:text-primary-600">
                <MarketplaceFlag marketplace={item.countryCode} />
                <span className="w-40 shrink-0 truncate font-mono text-xs" title={`${item.sku} · ${FEE_TYPE_META[item.feeType].label}`}>
                  {item.sku}
                </span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary-100">
                  <span className="block h-full rounded-full bg-primary-600" style={{ width: `${(item.monthlyImpact / max) * 100}%` }} />
                </span>
                <span className="w-28 shrink-0 text-right font-semibold tabular-nums text-danger-700">-{feeAmount(item.monthlyImpact, item.currency)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

const WeeklyCard: React.FC<{ summary: FeeSummary }> = ({ summary }) => (
  <SectionCard title="Increases per week" subtitle="last 8 weeks">
    <BarChart
      data={summary.weekly.map((week) => ({ label: format(parseISO(week.weekStart), 'MMM d'), fulfillment: week.fulfillment, other: week.other }))}
      xKey="label"
      stacked
      height={220}
      yKeys={[
        { key: 'fulfillment', name: 'FBA fulfillment', color: '#111827' },
        { key: 'other', name: 'Referral / Storage', color: '#f59e0b' },
      ]}
    />
  </SectionCard>
)

/** Alerts › Fees › Dashboard: open increases, the money at stake, per fee type, the biggest SKUs and the last 8 weeks. */
export const DashboardTab: React.FC = () => {
  const filters = useStagedFilters(DEFAULT_SCOPE, () => undefined)
  const { draft, setDraft, applied, changed } = filters
  const scope = scopeOf(applied)
  const { data, isLoading, isFetching, isError, refetch } = useGetFeeSummaryQuery(scope)
  const link = { countries: scope.countries.join(',') || undefined, feeTypes: undefined, from: scope.from, to: scope.to }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Pick filters, then filter</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset} applyLabel="Filter" applyIcon={<FunnelIcon />}>
          <FeeScopeFields draft={draft} setDraft={setDraft} changed={changed} idPrefix="fee-dash" />
        </FilterBar>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-10">
          <Spinner size="sm" />
        </div>
      ) : isError || !data ? (
        <Alert variant="danger" className="flex flex-wrap items-center justify-between gap-2">
          Could not load the dashboard.
          <button type="button" className="font-medium underline" onClick={() => void refetch()}>
            Try again
          </button>
        </Alert>
      ) : (
        <div className={cn('space-y-4', isFetching && 'opacity-70 transition-opacity')}>
          <Kpis summary={data} scope={link} />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
            <TopImpactCard summary={data} />
            <WeeklyCard summary={data} />
          </div>
        </div>
      )}
    </div>
  )
}
