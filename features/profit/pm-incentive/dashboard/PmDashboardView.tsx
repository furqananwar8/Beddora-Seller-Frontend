'use client'

import React, { useMemo, useState } from 'react'
import { currentMonth, type MonthValue } from '@/components/month-picker/MonthPicker'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { KpiCard } from '@/design-system/kpi'
import { useLocalStorage } from '@/hooks/useLocalStorage'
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
const FILTER_WIDTH = 'w-48'

const FilterField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className={FILTER_WIDTH}>
    <span className="mb-1 block text-xs text-text-muted">{label}</span>
    {children}
  </div>
)

/** Profit > PM Dashboard: every product manager's month at a glance, from the Amazon SKUs they manage. */
export const PmDashboardView: React.FC = () => {
  const [month, setMonth] = useState<MonthValue>(currentMonth)
  const [countries, setCountries] = useState<Option[]>([])
  const [pickedManagers, setPickedManagers] = useState<Option[]>([])
  const [inputsByMonth] = useLocalStorage<Record<MonthValue, MonthInputs>>(INCENTIVE_INPUTS_KEY, {})
  const data = usePmDashboard(month, countries.map((o) => o.id), pickedManagers.map((o) => o.id))
  const inputs = inputsByMonth[month] ?? DEFAULT_INPUTS

  const managerOptions: Option[] = useMemo(() => data.managers.map((m) => ({ id: m.id, name: m.name })), [data.managers])

  // The incentive is worked out across all managers (the team bonus depends on everyone), then shown for the picked one.
  const scorecard = useMemo<ScorecardRow[]>(() => {
    const months = data.pmRows.map((r): ManagerMonth => ({ id: r.manager.id, name: r.manager.name, salesUsd: r.sales.salesUsd, acosPct: r.sales.acosPct, tacosPct: r.sales.tacosPct, ...(inputs.metrics[r.manager.id] ?? NO_METRICS) }))
    const result = calculateIncentives(months, inputs.company, inputs.picks)
    return data.pmRows.map((r) => ({ ...r, incentivePkr: result.payouts.find((p) => p.manager.id === r.manager.id)?.total ?? 0 }))
  }, [data.pmRows, inputs])
  const shown = pickedManagers.length ? scorecard.filter((r) => pickedManagers.some((o) => o.id === r.manager.id)) : scorecard

  const { tiles } = data
  const settledUnits = data.productRows.reduce((sum, r) => sum + r.row.unitsSold, 0)
  return (
    <>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">PM Dashboard</h1>
        <p className="text-sm text-text-muted">Sales, profit, TACOS and ACOS of each product manager&apos;s Amazon SKUs for the month</p>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FilterField label="Channel">
          <SearchableSelect options={CHANNELS} value={CHANNELS[0]} onChange={() => undefined} getKey={(o) => o.id} getLabel={(o) => o.name} ariaLabel="Channel" />
        </FilterField>
        <FilterField label="Country">
          <SearchableSelect<Option> multiple options={COUNTRY_OPTIONS} value={countries} onChange={(next) => setCountries(next)} getKey={(o) => o.id} getLabel={(o) => o.name} placeholder="All countries" ariaLabel="Country" />
        </FilterField>
        <FilterField label="PM Manager">
          <SearchableSelect<Option> multiple options={managerOptions} value={pickedManagers} onChange={(next) => setPickedManagers(next)} getKey={(o) => o.id} getLabel={(o) => o.name} placeholder="All PM Managers" ariaLabel="PM Manager" />
        </FilterField>
        <div className="ml-auto">
          <span className="mb-1 block text-xs text-text-muted">Month</span>
          <MonthSelect value={month} onChange={setMonth} />
        </div>
      </div>

      {data.error && <div className="mb-4 rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">Could not load the figures. Refresh to try again.</div>}

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard title="Live Sales (MTD)" value={formatUsd(tiles.liveSales.salesUsd)} subtitle={`Live Report • ${tiles.liveUnits.toLocaleString('en-US')} units`} />
        <KpiCard title="Settlement Sales (MTD)" value={formatUsd(pickedManagers.length ? tiles.settled.salesUsd : data.settlementSalesUsd)} subtitle={`Settlement Report • ${settledUnits.toLocaleString('en-US')} units`} />
        <KpiCard title="Net Profit (MTD)" value={<span className={cn(tiles.netProfit < 0 && 'text-danger-600')}>{`${tiles.netProfit < 0 ? '-' : ''}${formatUsd(Math.abs(tiles.netProfit))}`}</span>} subtitle={`Before est. storage ${formatUsd(tiles.storage)}`} />
        <KpiCard title="TACOS" value={`${tiles.liveSales.tacosPct.toFixed(2)}%`} subtitle={`Full payout limit: ${TACOS_LIMIT_PCT}%`} />
        <KpiCard title="ACOS" value={`${tiles.liveSales.acosPct.toFixed(2)}%`} subtitle={`Full payout limit: ${ACOS_LIMIT_PCT}%`} />
        <KpiCard title="Forecast (Live)" value={formatUsd(tiles.forecast)} subtitle={`Month-to-date pace over ${tiles.elapsed} days`} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SalesByMonthChart months={data.months} />
        <NetProfitByMonthChart months={data.months} />
        <SalesShareChart rows={scorecard} totalUsd={scorecard.reduce((sum, r) => sum + r.sales.salesUsd, 0)} />
        <TacosByPmChart rows={scorecard} />
      </div>

      <div className="grid gap-4">
        <PmScorecardTable rows={shown} loading={data.loading} />
        <PmProductsTable rows={data.productRows} loading={data.loading} />
      </div>
    </>
  )
}
