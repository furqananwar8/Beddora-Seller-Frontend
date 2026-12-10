'use client'

import React, { useMemo } from 'react'
import { currentMonth, type MonthValue } from '@/components/month-picker/MonthPicker'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { KpiCard } from '@/design-system/kpi'
import { Spinner } from '@/design-system/loaders'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useGetProductManagersQuery } from '@/services/api/productManagers.api'
import { cn } from '@/utils/cn'
import { formatUsd } from '../format'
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
  countries: Option[]
  managers: Option[]
}

/** A tile's figure, or a spinner until its section arrives over SSE. */
const figure = (ready: boolean, value: React.ReactNode) => (ready ? value : <Spinner />)

/** Profit > PM Dashboard: every product manager's month at a glance, from the Amazon SKUs they manage. */
export const PmDashboardView: React.FC = () => {
  const defaults = useMemo<DashboardFilters>(() => ({ month: currentMonth(), countries: [], managers: [] }), [])
  const filters = useStagedFilters(defaults)
  const { draft, setDraft, applied, changed } = filters
  const { data: managerList = [] } = useGetProductManagersQuery()
  const managerOptions: Option[] = useMemo(() => managerList.map((m) => ({ id: m.id, name: m.name })), [managerList])

  const [inputsByMonth] = useLocalStorage<Record<MonthValue, MonthInputs>>(INCENTIVE_INPUTS_KEY, {})
  const data = usePmDashboard(applied.month, applied.countries.map((o) => o.id), applied.managers.map((o) => o.id))
  const inputs = inputsByMonth[applied.month] ?? DEFAULT_INPUTS

  // The incentive is worked out across all managers (the team bonus depends on everyone), then shown for the picked ones.
  const scorecard = useMemo<ScorecardRow[] | undefined>(() => {
    if (!data.pmRows) return undefined
    const months = data.pmRows.map((r): ManagerMonth => ({ id: r.manager.id, name: r.manager.name, salesUsd: r.sales.salesUsd, acosPct: r.sales.acosPct, tacosPct: r.sales.tacosPct, ...(inputs.metrics[r.manager.id] ?? NO_METRICS) }))
    const result = calculateIncentives(months, inputs.company, inputs.picks)
    return data.pmRows.map((r) => ({ ...r, incentivePkr: result.payouts.find((p) => p.manager.id === r.manager.id)?.total ?? 0 }))
  }, [data.pmRows, inputs])
  const shown = scorecard && (applied.managers.length ? scorecard.filter((r) => applied.managers.some((o) => o.id === r.manager.id)) : scorecard)

  const { tiles } = data
  const ready = Boolean(tiles)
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
              <SearchableSelect<Option> multiple options={COUNTRY_OPTIONS} value={draft.countries} onChange={(next) => setDraft('countries', next)} getKey={(o) => o.id} getLabel={(o) => o.name} placeholder="All countries" ariaLabel="Country" />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="PM Manager">
              <SearchableSelect<Option> multiple options={managerOptions} value={draft.managers} onChange={(next) => setDraft('managers', next)} getKey={(o) => o.id} getLabel={(o) => o.name} placeholder="All PM Managers" ariaLabel="PM Manager" />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Month">
              <MonthSelect value={draft.month} onChange={(next) => setDraft('month', next)} />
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
        <KpiCard title="Live Sales (MTD)" value={figure(ready, formatUsd(tiles?.liveSales.salesUsd ?? 0))} subtitle={ready ? `Live Report • ${tiles!.liveUnits.toLocaleString('en-US')} units` : 'Loading…'} />
        <KpiCard title="Settlement Sales (MTD)" value={figure(ready, formatUsd(applied.managers.length ? tiles?.settled.salesUsd ?? 0 : tiles?.settlementSalesUsd ?? 0))} subtitle={ready ? `Settlement Report • ${tiles!.settledUnits.toLocaleString('en-US')} units` : 'Loading…'} />
        <KpiCard title="Net Profit (MTD)" value={figure(ready, <span className={cn((tiles?.netProfit ?? 0) < 0 && 'text-danger-600')}>{`${(tiles?.netProfit ?? 0) < 0 ? '-' : ''}${formatUsd(Math.abs(tiles?.netProfit ?? 0))}`}</span>)} subtitle={ready ? `Before est. storage ${formatUsd(tiles!.storage)}` : 'Loading…'} />
        <KpiCard title="TACOS" value={figure(ready, `${(tiles?.liveSales.tacosPct ?? 0).toFixed(2)}%`)} subtitle={`Full payout limit: ${TACOS_LIMIT_PCT}%`} />
        <KpiCard title="ACOS" value={figure(ready, `${(tiles?.liveSales.acosPct ?? 0).toFixed(2)}%`)} subtitle={`Full payout limit: ${ACOS_LIMIT_PCT}%`} />
        <KpiCard title="Forecast (Live)" value={figure(ready, formatUsd(tiles?.forecast ?? 0))} subtitle={ready ? `Month-to-date pace over ${tiles!.elapsed} days` : 'Loading…'} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SalesByMonthChart months={data.months} />
        <NetProfitByMonthChart months={data.months} />
        <SalesShareChart rows={scorecard} totalUsd={(scorecard ?? []).reduce((sum, r) => sum + r.sales.salesUsd, 0)} />
        <TacosByPmChart rows={scorecard} />
      </div>

      <div className="grid gap-4">
        <PmScorecardTable rows={shown} />
        <PmProductsTable rows={data.products} managerNames={data.managerNames} />
      </div>
    </>
  )
}
