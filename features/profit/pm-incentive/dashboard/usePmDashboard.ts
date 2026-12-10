import { useMemo } from 'react'
import { parse } from 'date-fns'
import { monthLabel, type MonthValue } from '@/components/month-picker/MonthPicker'
import { useGetAccountsQuery } from '@/services/api/accounts.api'
import { useAppSelector } from '@/store/hooks'
import { ALL_MARKETPLACES } from '@/utils/profitDashboard.util'
import { MARKETPLACES } from '@/utils/marketplaces'
import { INCENTIVE_PLAN } from '../plan/incentivePlan'
import { usePmDashboardStream, type PmProduct, type PmSales, type TilesSection } from './usePmDashboardStream'

/** The Marketplace filter's options; none picked means every marketplace. */
export const MARKETPLACE_OPTIONS = MARKETPLACES.map(({ id, name }) => ({ id, name }))

/** The payout limits the mockup's bars are drawn against: the plan's best (target achieved) tier. */
export const TACOS_LIMIT_PCT = INCENTIVE_PLAN.tacosTierMaxPct[INCENTIVE_PLAN.tacosTierMaxPct.length - 1]
export const ACOS_LIMIT_PCT = INCENTIVE_PLAN.acosTierMaxPct[INCENTIVE_PLAN.acosTierMaxPct.length - 1]

/** One colour per manager, in scorecard order: the Sales share chart and the manager avatars use the same one. */
export const PM_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']

/** What a manager's avatar and detail line show. */
export interface ManagerInfo {
  name: string
  skus: number
  shareOfSales: number
  color: string
}

export interface MonthPoint {
  label: string
  sales: number
  netProfit: number
}

export interface PmRow {
  manager: { id: string; name: string }
  skus: number
  sales: PmSales
  byMarketplace: Array<{ marketplace: string; salesUsd: number }>
  shareOfSales: number
}

export type { PmProduct, TilesSection }

/**
 * The numbers of Profit > PM Dashboard for one month, marketplace and (optionally) some managers, streamed section by
 * section from the server (which caches them per selection). A section that has not arrived is `undefined`.
 */
export function usePmDashboard(month: MonthValue, marketplaceIds: string[], managerIds: string[], currency: string) {
  const accountFilter = useAppSelector((state) => state.profit.filters.accountId)
  const { data: accounts } = useGetAccountsQuery()
  const accountId = accountFilter || accounts?.[0]?.id
  const marketplaces = marketplaceIds.length ? marketplaceIds : ALL_MARKETPLACES
  const stream = usePmDashboardStream(accountId ? { accountId, month, marketplaces, managerIds, currency } : null)
  const { scorecard, products, tiles, trend } = stream.sections

  const pmRows = useMemo<PmRow[] | undefined>(() => scorecard?.map((r) => ({ manager: { id: r.managerId, name: r.name }, skus: r.skus, sales: r.sales, byMarketplace: r.byMarketplace, shareOfSales: r.shareOfSales })), [scorecard])
  const months = useMemo<MonthPoint[] | undefined>(
    () => trend?.map((point) => ({ label: monthLabel(point.month).split(' ')[0].slice(0, 3), sales: point.sales, netProfit: point.netProfit })),
    [trend],
  )
  const managerInfo = useMemo(() => new Map<string, ManagerInfo>((scorecard ?? []).map((r, i) => [r.managerId, { name: r.name, skus: r.skus, shareOfSales: r.shareOfSales, color: PM_COLORS[i % PM_COLORS.length] }])), [scorecard])

  return {
    pmRows,
    products: products?.rows,
    managerInfo,
    tiles,
    months,
    managers: useMemo(() => (scorecard ?? []).map((r) => ({ id: r.managerId, name: r.name })), [scorecard]),
    monthStart: parse(month, 'yyyy-MM', new Date()),
    streaming: stream.streaming,
    error: stream.error,
    reload: stream.reload,
  }
}
