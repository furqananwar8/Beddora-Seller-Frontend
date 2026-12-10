'use client'

import React, { useMemo } from 'react'
import { currentMonth, type MonthValue } from '@/components/month-picker/MonthPicker'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { MultiSelectInput } from '@/components/multi-select-input/MultiSelectInput'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { KpiCard } from '@/design-system/kpi'
import { Spinner } from '@/design-system/loaders'
import { useGetProductManagersQuery } from '@/services/api/productManagers.api'
import { cn } from '@/utils/cn'
import { currencyForMarketplaceSelection, REPORT_CURRENCY_OPTIONS, type ReportCurrency } from '@/utils/marketplaceCurrency'
import { formatMoney } from '../format'
import { MonthSelect } from '../PmIncentiveView'
import { NetProfitByMonthChart, SalesByMonthChart, SalesShareChart } from './PmDashboardCharts'
import { PmProductsTable, PmScorecardTable } from './PmDashboardTables'
import { ACOS_LIMIT_PCT, MARKETPLACE_OPTIONS, TACOS_LIMIT_PCT, usePmDashboard } from './usePmDashboard'

interface Option {
  id: string
  name: string
}

/** Only Amazon has product managers' SKUs with ad figures, so it is the one channel. */
const CHANNELS: Option[] = [{ id: 'amazon', name: 'Amazon' }]

interface DashboardFilters extends Record<string, unknown> {
  month: MonthValue
  marketplaces: string[]
  managers: string[]
  currency: ReportCurrency
}

const MARKETPLACE_IDS = MARKETPLACE_OPTIONS.map((o) => o.id)
const DEFAULT_CURRENCY: ReportCurrency = 'CAD'
const CURRENCY_OPTIONS = REPORT_CURRENCY_OPTIONS.map(({ value, label }) => ({ id: value, name: label }))

/** Everything picked means "no narrowing": the server then also keeps SKUs nobody manages, as the Profit dashboard does. */
const isNarrowed = (picked: string[], all: string[]) => picked.length > 0 && picked.length < all.length
const narrowed = (picked: string[], all: string[]) => (isNarrowed(picked, all) ? picked : [])

/** Waits for the managers, so "all managers" can be the preselected default (as "all marketplaces" is). */
export const PmDashboardView: React.FC = () => {
  const { data: managerList } = useGetProductManagersQuery()
  const managerOptions: Option[] = useMemo(() => (managerList ?? []).map((m) => ({ id: m.id, name: m.name })), [managerList])
  if (!managerList) return <div className="flex min-h-[60vh] items-center justify-center"><Spinner /></div>
  return <PmDashboard managerOptions={managerOptions} />
}

/** Profit > PM Dashboard: every product manager's month at a glance, from the Amazon SKUs they manage. */
const PmDashboard: React.FC<{ managerOptions: Option[] }> = ({ managerOptions }) => {
  const managerIds = useMemo(() => managerOptions.map((o) => o.id), [managerOptions])
  const defaults = useMemo<DashboardFilters>(() => ({ month: currentMonth(), marketplaces: MARKETPLACE_IDS, managers: managerIds, currency: DEFAULT_CURRENCY }), [managerIds])
  const filters = useStagedFilters(defaults)
  const { draft, setDraft, applied, changed } = filters
  // The report currency follows the marketplace like on the Settlement report: one marketplace picked switches it.
  const pickMarketplaces = (next: string[]) => {
    setDraft('marketplaces', next)
    setDraft('currency', currencyForMarketplaceSelection(next, draft.currency) as ReportCurrency)
  }

  const data = usePmDashboard(applied.month, applied.marketplaces.length ? applied.marketplaces : MARKETPLACE_IDS, narrowed(applied.managers, managerIds), applied.currency)
  // Every manager's row is kept for the Sales share chart; the scorecard shows only the picked ones.
  const scorecard = data.pmRows
  const shown = scorecard && (isNarrowed(applied.managers, managerIds) ? scorecard.filter((r) => applied.managers.includes(r.manager.id)) : scorecard)

  const { tiles } = data
  const ready = Boolean(tiles)
  const currency = applied.currency
  const money = (value: number) => formatMoney(value, currency)
  return (
    <>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">PM Dashboard</h1>
        <p className="text-sm text-text-muted">Sales, profit, TACOS and ACOS of each product manager&apos;s Amazon SKUs for the month</p>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem>
            <FormField label="Channel">
              <SearchableSelect options={CHANNELS} value={CHANNELS[0]} onChange={() => undefined} getKey={(o) => o.id} getLabel={(o) => o.name} ariaLabel="Channel" />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Marketplace">
              <MultiSelectInput title="Marketplace" allLabel="All marketplaces" placeholder="All marketplaces" options={MARKETPLACE_OPTIONS} value={draft.marketplaces} onChange={pickMarketplaces} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="PM Manager">
              <MultiSelectInput title="PM Manager" allLabel="All PM Managers" placeholder="All PM Managers" options={managerOptions} value={draft.managers} onChange={(next) => setDraft('managers', next)} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Currency">
              <MultiSelectInput single title="Currency" options={CURRENCY_OPTIONS} value={[draft.currency]} onChange={(next) => setDraft('currency', next[0] as ReportCurrency)} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Month">
              <MonthSelect fill value={draft.month} onChange={(next) => setDraft('month', next)} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      {data.error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          <span>Could not load the figures.</span>
          <button type="button" className="font-medium underline" onClick={data.reload}>Try again</button>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard title="Live Sales (MTD)" loading={!ready} value={money(tiles?.liveSales.salesUsd ?? 0)} subtitle={`Live Report • ${(tiles?.liveUnits ?? 0).toLocaleString('en-US')} units`} />
        <KpiCard title="Settlement Sales (MTD)" loading={!ready} value={money(isNarrowed(applied.managers, managerIds) ? tiles?.settled.salesUsd ?? 0 : tiles?.settlementSalesUsd ?? 0)} subtitle={`Settlement Report • ${(tiles?.settledUnits ?? 0).toLocaleString('en-US')} units`} />
        <KpiCard title="Net Profit (MTD)" loading={!ready} value={<span className={cn((tiles?.netProfit ?? 0) < 0 && 'text-danger-600')}>{money(tiles?.netProfit ?? 0)}</span>} subtitle={`Before est. storage ${money(tiles?.storage ?? 0)}`} />
        <KpiCard title="TACOS" loading={!ready} value={`${(tiles?.liveSales.tacosPct ?? 0).toFixed(2)}%`} subtitle={`Full payout limit: ${TACOS_LIMIT_PCT}%`} />
        <KpiCard title="ACOS" loading={!ready} value={`${(tiles?.liveSales.acosPct ?? 0).toFixed(2)}%`} subtitle={`Full payout limit: ${ACOS_LIMIT_PCT}%`} />
        <KpiCard title="Forecast (Live)" loading={!ready} value={money(tiles?.forecast ?? 0)} subtitle={`Month-to-date pace over ${tiles?.elapsed ?? 0} days`} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <SalesByMonthChart months={data.months} currency={currency} />
        <NetProfitByMonthChart months={data.months} currency={currency} />
        <SalesShareChart rows={scorecard} totalUsd={(scorecard ?? []).reduce((sum, r) => sum + r.sales.salesUsd, 0)} currency={currency} />
      </div>

      <div className="grid gap-4">
        <PmScorecardTable rows={shown} currency={currency} />
        <PmProductsTable rows={data.products} managers={data.managerInfo} currency={currency} />
      </div>
    </>
  )
}
