'use client'

import React, { useMemo, useRef, useState } from 'react'
import { currentMonth, MonthPicker, monthLabel, type MonthValue } from '@/components/month-picker/MonthPicker'
import { Button } from '@/design-system/buttons'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useDismiss } from '@/hooks/useDismiss'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useGetProductManagersQuery, type ProductManager } from '@/services/api/productManagers.api'
import { CompanyPanel, RewardsPanel, TotalsPanel } from './IncentiveSettingsPanels'
import { ManagerIncentiveCard, type ManualMetrics } from './ManagerIncentiveCard'
import { pmViewSubject } from './pmViews'
import { ProductManagerDialog } from './managers/ProductManagerDialog'
import { calculateIncentives, type CompanyMonth, type ManagerMonth, type RewardPicks } from './plan/incentiveCalculator'
import { EMPTY_SALES, useManagerSales } from './useManagerProducts'

/** Where the typed-in month inputs are kept; the PM Dashboard reads the same ones. */
export const INCENTIVE_INPUTS_KEY = 'pm-incentive-inputs'

/** What is typed in for one month, kept in this browser so a refresh does not lose it. */
export interface MonthInputs {
  company: CompanyMonth
  picks: RewardPicks
  metrics: Record<string, ManualMetrics>
}

export const DEFAULT_INPUTS: MonthInputs = {
  company: { pkrPerUsd: 280, marginPct: 13, gateOnMargin: true },
  picks: { winners: {}, ramadan: false },
  metrics: {},
}

export const NO_METRICS: ManualMetrics = { categoryRank: 0 }

/** A button showing the month, opening the month picker; months after `max` (default: this month) cannot be picked. */
export const MonthSelect: React.FC<{ value: MonthValue; onChange: (month: MonthValue) => void; max?: MonthValue; /** Fills a filter box: the same width and height as the dropdowns beside it. */ fill?: boolean }> = ({ value, onChange, max = currentMonth(), fill }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, () => setOpen(false))
  return (
    <div ref={ref} className="relative">
      {fill ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text-primary hover:bg-surface-secondary focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200">
          <span className="truncate">{monthLabel(value)}</span>
          <svg className={`h-4 w-4 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
        </button>
      ) : (
        <Button type="button" size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {monthLabel(value)}
        </Button>
      )}
      {open && (
        <div className={`absolute z-20 mt-1 w-64 shadow-lg ${fill ? 'left-0' : 'right-0'}`}>
          <MonthPicker
            value={value}
            max={max}
            onChange={(month) => {
              onChange(month)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}

/** Profit > PM Incentive: one product manager's incentive for the month, worked out from the SKUs they manage. */
export const PmIncentiveView: React.FC = () => {
  const [month, setMonth] = useState<MonthValue>(currentMonth)
  const [inputsByMonth, setInputsByMonth] = useLocalStorage<Record<MonthValue, MonthInputs>>(INCENTIVE_INPUTS_KEY, {})
  const inputs = inputsByMonth[month] ?? DEFAULT_INPUTS
  const [selectedId, setSelectedId] = useState('')
  const [dialog, setDialog] = useState<{ manager: ProductManager | null } | null>(null)
  const canWrite = useAppAbility().can('write', pmViewSubject('managers'))

  const { data: managers = [], isLoading, isError } = useGetProductManagersQuery()
  const { salesByManager, isFetching } = useManagerSales(month, managers)
  const activeId = managers.some((m) => m.id === selectedId) ? selectedId : (managers[0]?.id ?? '')

  const result = useMemo(() => {
    const months = managers.map((manager): ManagerMonth => {
      const sales = salesByManager.get(manager.id) ?? EMPTY_SALES
      return { id: manager.id, name: manager.name, salesUsd: sales.salesUsd, acosPct: sales.acosPct, tacosPct: sales.tacosPct, ...(inputs.metrics[manager.id] ?? NO_METRICS) }
    })
    return calculateIncentives(months, inputs.company, inputs.picks)
  }, [managers, salesByManager, inputs])

  const update = (patch: Partial<MonthInputs>) => setInputsByMonth((all) => ({ ...all, [month]: { ...(all[month] ?? DEFAULT_INPUTS), ...patch } }))

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">PM Incentive</h1>
          <p className="text-sm text-text-muted">Each product manager&apos;s monthly incentive in PKR, from the sales, ACoS and TACoS of the Amazon SKUs they manage</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <MonthSelect value={month} onChange={setMonth} />
        </div>
      </div>

      {isError ? (
        <div className="rounded-xl border border-danger-200 bg-danger-50 p-8 text-center text-sm text-danger-700">Could not load the product managers. Refresh to try again.</div>
      ) : !isLoading && managers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-muted">
          No product managers yet. {canWrite ? 'Add one in PM Managers and assign the products they manage to see their incentive.' : 'Ask an admin to add them.'}
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ManagerIncentiveCard
            managers={managers}
            selectedId={activeId}
            onSelect={setSelectedId}
            onEdit={canWrite ? (manager) => setDialog({ manager }) : undefined}
            sales={salesByManager.get(activeId) ?? EMPTY_SALES}
            metrics={inputs.metrics[activeId] ?? NO_METRICS}
            onMetricsChange={(metrics) => update({ metrics: { ...inputs.metrics, [activeId]: metrics } })}
            payout={result.payouts.find((p) => p.manager.id === activeId)}
            loading={isLoading || isFetching}
          />
          <div className="grid gap-4">
            <CompanyPanel company={inputs.company} onChange={(company) => update({ company })} result={result} />
            <RewardsPanel managers={managers} picks={inputs.picks} onChange={(picks) => update({ picks })} />
            <TotalsPanel result={result} pkrPerUsd={inputs.company.pkrPerUsd} />
          </div>
        </div>
      )}

      <ProductManagerDialog isOpen={dialog !== null} manager={dialog?.manager} onClose={() => setDialog(null)} onSaved={(saved) => setSelectedId(saved.id)} />
    </>
  )
}
