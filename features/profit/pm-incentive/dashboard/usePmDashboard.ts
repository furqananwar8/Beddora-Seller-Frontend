import { useMemo } from 'react'
import { addMonths, differenceInCalendarDays, endOfMonth, format, getDaysInMonth, isSameMonth, parse } from 'date-fns'
import { monthLabel, type MonthValue } from '@/components/month-picker/MonthPicker'
import { useGetAccountsQuery } from '@/services/api/accounts.api'
import { skusOn, useGetProductManagersQuery, type ProductManager } from '@/services/api/productManagers.api'
import { useGetProfitSummaryQuery, useGetSettlementReportProductsQuery, useGetSettlementReportSummaryQuery, type ProductProfitBreakdown } from '@/services/api/profit.api'
import { useAppSelector } from '@/store/hooks'
import { ALL_MARKETPLACES } from '@/utils/profitDashboard.util'
import { MARKETPLACES } from '@/utils/marketplaces'
import { INCENTIVE_PLAN } from '../plan/incentivePlan'
import { monthRange, salesOf, useAmazonProducts, type ManagerSales } from '../useManagerProducts'

/** The Country filter's options; none picked means every marketplace. */
export const COUNTRY_OPTIONS = MARKETPLACES.map(({ id, name }) => ({ id, name }))

/** The payout limits the mockup's bars are drawn against: the plan's best (target achieved) tier. */
export const TACOS_LIMIT_PCT = INCENTIVE_PLAN.tacosTierMaxPct[INCENTIVE_PLAN.tacosTierMaxPct.length - 1]
export const ACOS_LIMIT_PCT = INCENTIVE_PLAN.acosTierMaxPct[INCENTIVE_PLAN.acosTierMaxPct.length - 1]

/** Months shown in the two trend charts: the picked one and the three before it. */
const TREND_MONTHS = 4

export interface MonthPoint {
  label: string
  sales: number
  netProfit: number
}

export interface PmRow {
  manager: ProductManager
  skus: number
  sales: ManagerSales
  shareOfSales: number
}

export interface ProductRow {
  row: ProductProfitBreakdown
  manager: ProductManager | undefined
  tacosPct: number
  acosPct: number
  /** Net profit less the storage estimates, which the profit figure does not include. */
  netProfitAfterStorage: number
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 10000) / 100 : 0)
const storageOf = (row: ProductProfitBreakdown) => (row.estimatedStorageFee ?? 0) + (row.longTermStorageFee ?? 0)

/** The numbers of Profit > PM Dashboard for one month, country and (optionally) one manager. */
/** The settlement report lists parent listings with their SKUs inside; the dashboard works on the SKUs. */
const skuRows = (rows: ProductProfitBreakdown[]): ProductProfitBreakdown[] => rows.flatMap((row) => (row.children?.length ? row.children : [row]))

export function usePmDashboard(month: MonthValue, countryIds: string[], managerIds: string[]) {
  const range = useMemo(() => monthRange(month), [month])
  const marketplaces = countryIds.length ? countryIds : ALL_MARKETPLACES
  const accountFilter = useAppSelector((state) => state.profit.filters.accountId)
  const { data: accounts } = useGetAccountsQuery()
  const accountId = accountFilter || accounts?.[0]?.id
  const common = { accountId, marketplaces, currency: 'USD' as const, ...range }

  const { data: managers = [], isLoading: managersLoading } = useGetProductManagersQuery()
  const live = useAmazonProducts(range, marketplaces)
  const settlement = useGetSettlementReportProductsQuery({ ...common, groupBy: 'none' }, { skip: !accountId })
  const settlementSummary = useGetSettlementReportSummaryQuery({ ...common, preset: 'custom' }, { skip: !accountId })

  // One summary per trend month (a fixed count of hooks, oldest first).
  const monthKeys = useMemo(() => Array.from({ length: TREND_MONTHS }, (_, i) => format(addMonths(parse(month, 'yyyy-MM', new Date()), i - (TREND_MONTHS - 1)), 'yyyy-MM')), [month])
  const trend = monthKeys.map((key) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- TREND_MONTHS is a constant, so the hooks run in the same order every render.
    useGetProfitSummaryQuery({ accountId, marketplaces, currency: 'CAD', preset: 'custom', ...monthRange(key) }, { skip: !accountId }),
  )

  const settlementRows = useMemo(() => skuRows(settlement.data ?? []), [settlement.data])
  const picked = managerIds.join(',')
  const managerOfSku = useMemo(() => {
    const map = new Map<string, ProductManager>()
    for (const m of managers) for (const sku of skusOn(m, 'amazon')) map.set(sku, m)
    return map
  }, [managers])

  const scoped = (rows: ProductProfitBreakdown[]) => (managerIds.length ? rows.filter((row) => managerIds.includes(managerOfSku.get(row.sku)?.id ?? '')) : rows)

  const pmRows = useMemo<PmRow[]>(() => {
    const bySku = new Map(settlementRows.map((row) => [row.sku, row]))
    const rows = managers.map((m) => {
      const skus = skusOn(m, 'amazon')
      return { manager: m, skus: skus.length, sales: salesOf(skus.flatMap((sku) => bySku.get(sku) ?? [])) }
    })
    const total = rows.reduce((sum, r) => sum + r.sales.salesUsd, 0)
    return rows.map((r) => ({ ...r, shareOfSales: pct(r.sales.salesUsd, total) }))
  }, [managers, settlementRows])

  const productRows = useMemo<ProductRow[]>(
    () =>
      scoped(settlementRows)
        .map((row) => ({
          row,
          manager: managerOfSku.get(row.sku),
          tacosPct: pct(Math.abs(row.advertisingCost), row.salesRevenue),
          acosPct: pct(Math.abs(row.advertisingCost), row.advertisingSales ?? 0),
          netProfitAfterStorage: row.netProfit - storageOf(row),
        }))
        .sort((a, b) => b.row.salesRevenue - a.row.salesRevenue),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settlementRows, managerOfSku, picked],
  )

  const tiles = useMemo(() => {
    const liveSales = salesOf(scoped(live.rows))
    const settled = salesOf(scoped(settlementRows))
    const netProfit = scoped(settlementRows).reduce((sum, row) => sum + row.netProfit, 0)
    const storage = scoped(settlementRows).reduce((sum, row) => sum + storageOf(row), 0)
    const liveUnits = scoped(live.rows).reduce((sum, row) => sum + row.unitsSold, 0)
    // Forecast = month-to-date pace carried to the month end (the current month only).
    const start = parse(month, 'yyyy-MM', new Date())
    const now = new Date()
    const elapsed = isSameMonth(start, now) ? differenceInCalendarDays(now, start) + 1 : getDaysInMonth(start)
    const forecast = (liveSales.salesUsd / Math.max(elapsed, 1)) * getDaysInMonth(start)
    return { liveSales, liveUnits, settled, netProfit, storage, forecast, elapsed, monthEnd: endOfMonth(start) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.rows, settlementRows, managerOfSku, picked, month])

  const months: MonthPoint[] = monthKeys.map((key, i) => ({
    label: monthLabel(key).split(' ')[0].slice(0, 3),
    sales: trend[i].data?.summary.totalRevenue ?? 0,
    netProfit: trend[i].data?.summary.totalProfit ?? 0,
  }))

  return {
    managers,
    pmRows,
    productRows,
    tiles,
    months,
    settlementSalesUsd: settlementSummary.data?.summary.totalRevenue ?? 0,
    settlementUnits: settlementSummary.data?.summary.totalUnits ?? 0,
    loading: managersLoading || live.isFetching || settlement.isFetching,
    error: live.isError || settlement.isError,
  }
}
