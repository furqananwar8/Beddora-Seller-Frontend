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
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useGetProductManagersQuery } from '@/services/api/productManagers.api'
import { cn } from '@/utils/cn'
import { currencyForMarketplaceSelection, REPORT_CURRENCY_OPTIONS, type ReportCurrency } from '@/utils/marketplaceCurrency'
import { formatMoney } from '../format'
import { DEFAULT_INPUTS, INCENTIVE_INPUTS_KEY, MonthSelect, NO_METRICS, type MonthInputs } from '../PmIncentiveView'
import { calculateIncentives, type ManagerMonth } from '../plan/incentiveCalculator'
import { NetProfitByMonthChart, SalesByMonthChart, SalesShareChart, TacosByPmChart } from './PmDashboardCharts'
import { PmProductsTable, PmScorecardTable, type ScorecardRow } from './PmDashboardTables'
import { ACOS_LIMIT_PCT, COUNTRY_OPTIONS, TACOS_LIMIT_PCT, usePmDashboard } from './usePmDashboard'

interface Option {
  id: string
  name: string
}

/** Only Amazon has product managers' SKUs with ad figures, so it is the one channel. */
const CHANNELS: Option[] = [{ id: 'amazon', name: 'Amazon' }]

interface DashboardFilters extends Record<string, unknown> {
  month: MonthValue
  countries: string[]
  managers: string[]
  currency: ReportCurrency
}

const COUNTRY_IDS = COUNTRY_OPTIONS.map((o) => o.id)
const DEFAULT_CURRENCY: ReportCurrency = 'CAD'
const CURRENCY_OPTIONS = REPORT_CURRENCY_OPTIONS.map(({ value, label }) => ({ id: value, name: label }))

/** Everything picked means "no narrowing": the server then also keeps SKUs nobody manages, as the Profit dashboard does. */
const narrowed = (picked: string[], all: string[]) => (picked.length === all.length ? [] : picked)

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
  const defaults = useMemo<DashboardFilters>(() => ({ month: currentMonth(), countries: COUNTRY_IDS, managers: managerIds, currency: DEFAULT_CURRENCY }), [managerIds])
  const filters = useStagedFilters(defaults)
  const { draft, setDraft, applied, changed } = filters
  // The report currency follows the marketplace like on the Settlement report: one marketplace picked switches it.
  const pickCountries = (next: string[]) => {
    setDraft('countries', next)
    setDraft('currency', currencyForMarketplaceSelection(next, draft.currency) as ReportCurrency)
  }

  const [inputsByMonth] = useLocalStorage<Record<MonthValue, MonthInputs>>(INCENTIVE_INPUTS_KEY, {})
  const data = usePmDashboard(applied.month, applied.countries, narrowed(applied.managers, managerIds), applied.currency)
  const inputs = inputsByMonth[applied.month] ?? DEFAULT_INPUTS

  // The incentive is worked out across all managers (the team bonus depends on everyone), then shown for the picked ones.
  const scorecard = useMemo<ScorecardRow[] | undefined>(() => {
    if (!data.pmRows) return undefined
    const months = data.pmRows.map((r): ManagerMonth => ({ id: r.manager.id, name: r.manager.name, salesUsd: r.sales.salesUsd, acosPct: r.sales.acosPct, tacosPct: r.sales.tacosPct, ...(inputs.metrics[r.manager.id] ?? NO_METRICS) }))
    const result = calculateIncentives(months, inputs.company, inputs.picks)
    return data.pmRows.map((r) => ({ ...r, incentivePkr: result.payouts.find((p) => p.manager.id === r.manager.id)?.total ?? 0 }))
  }, [data.pmRows, inputs])
  const shown = scorecard && (applied.managers.length < managerIds.length ? scorecard.filter((r) => applied.managers.includes(r.manager.id)) : scorecard)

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
            <FormField label="Country">
              <MultiSelectInput title="Country" allLabel="All countries" options={COUNTRY_OPTIONS} value={draft.countries} onChange={pickCountries} minSelected={1} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="PM Manager">
              <MultiSelectInput title="PM Manager" allLabel="All PM Managers" options={managerOptions} value={draft.managers} onChange={(next) => setDraft('managers', next)} minSelected={1} />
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
        <KpiCard title="Settlement Sales (MTD)" loading={!ready} value={money(applied.managers.length < managerIds.length ? tiles?.settled.salesUsd ?? 0 : tiles?.settlementSalesUsd ?? 0)} subtitle={`Settlement Report • ${(tiles?.settledUnits ?? 0).toLocaleString('en-US')} units`} />
        <KpiCard title="Net Profit (MTD)" loading={!ready} value={<span className={cn((tiles?.netProfit ?? 0) < 0 && 'text-danger-600')}>{money(tiles?.netProfit ?? 0)}</span>} subtitle={`Before est. storage ${money(tiles?.storage ?? 0)}`} />
        <KpiCard title="TACOS" loading={!ready} value={`${(tiles?.liveSales.tacosPct ?? 0).toFixed(2)}%`} subtitle={`Full payout limit: ${TACOS_LIMIT_PCT}%`} />
        <KpiCard title="ACOS" loading={!ready} value={`${(tiles?.liveSales.acosPct ?? 0).toFixed(2)}%`} subtitle={`Full payout limit: ${ACOS_LIMIT_PCT}%`} />
        <KpiCard title="Forecast (Live)" loading={!ready} value={money(tiles?.forecast ?? 0)} subtitle={`Month-to-date pace over ${tiles?.elapsed ?? 0} days`} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SalesByMonthChart months={data.months} currency={currency} />
        <NetProfitByMonthChart months={data.months} currency={currency} />
        <SalesShareChart rows={scorecard} totalUsd={(scorecard ?? []).reduce((sum, r) => sum + r.sales.salesUsd, 0)} currency={currency} />
        <TacosByPmChart rows={scorecard} />
      </div>

      <div className="grid gap-4">
        <PmScorecardTable rows={shown} currency={currency} />
        <PmProductsTable rows={data.products} managers={data.managerInfo} currency={currency} />
      </div>
    </>
  )
}
