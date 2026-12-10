import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { API_BASE_URL } from '@/services/api/baseApi'
import { readSse, streamFailure } from '@/utils/sseStream'

export interface PmSales {
  salesUsd: number
  adSpendUsd: number
  acosPct: number
  tacosPct: number
  activeSkus: number
}

export interface ScorecardSection {
  managerId: string
  name: string
  skus: number
  sales: PmSales
  /** Sales per marketplace (only when several are picked), in the report currency. */
  byMarketplace: Array<{ marketplace: string; salesUsd: number }>
  shareOfSales: number
}

/** A product row as the server sends it: a parent carries its SKUs in `children`. */
export interface PmProduct {
  sku: string
  asin: string | null
  productTitle: string | null
  imageUrl: string | null
  marketplace?: string
  cogsRate: number
  promoRebates: number
  salesRevenue: number
  unitsSold: number
  advertisingCost: number
  advertisingSales: number
  netProfit: number
  /** Estimated + long-term storage, which the net profit does not include. */
  storage: number
  margin: number
  isParent: boolean
  managerIds: string[]
  children: PmProduct[]
}

export interface TilesSection {
  liveSales: PmSales
  liveUnits: number
  settled: PmSales
  settledUnits: number
  settlementSalesUsd: number
  netProfit: number
  storage: number
  forecast: number
  elapsed: number
  monthEnd: string
}

export interface TrendPoint {
  month: string
  sales: number
  netProfit: number
}

export interface PmDashboardSections {
  scorecard?: ScorecardSection[]
  products?: { rows: PmProduct[]; managerOf: Record<string, string> }
  tiles?: TilesSection
  trend?: TrendPoint[]
}

export interface PmDashboardStreamParams {
  accountId?: string
  month: string
  marketplaces: string[]
  managerIds: string[]
  currency: string
}

const urlOf = ({ accountId, month, marketplaces, managerIds, currency }: PmDashboardStreamParams) => {
  const query = new URLSearchParams({ month, currency })
  if (accountId) query.set('accountId', accountId)
  if (marketplaces.length) query.set('marketplaces', marketplaces.join(','))
  if (managerIds.length) query.set('managerIds', managerIds.join(','))
  return `${API_BASE_URL}/profit/pm-dashboard/stream?${query}`
}

/** A burst of changes (a sync loading many chunks) is one refresh. */
const REFRESH_DELAY_MS = 1500

/**
 * The PM dashboard's sections, each as soon as the server has built it (`GET …/pm-dashboard/stream`, Server-Sent Events).
 * A section that has not arrived is `undefined`, so its card shows a loader. New params (or `null`) abort the stream in
 * flight and start over empty. When the server says the figures changed (a sync, a refund load, a COGS edit, a manager
 * or SKU reassigned) the sections are streamed again in place: the old numbers stay on screen until each new one lands.
 */
export function usePmDashboardStream(params: PmDashboardStreamParams | null) {
  const [sections, setSections] = useState<PmDashboardSections>({})
  const [error, setError] = useState<string | null>(null)
  const [streaming, setStreaming] = useState(false)
  const [reloads, setReloads] = useState(0)
  const key = params ? JSON.stringify(params) : null
  const latest = useRef(params)
  latest.current = params
  /** Set by a pushed refresh: keep what is on screen until each section is replaced. */
  const keep = useRef(false)

  useEffect(() => {
    const current = latest.current
    if (!keep.current) setSections({})
    keep.current = false
    setError(null)
    if (!key || !current) {
      setStreaming(false)
      return
    }
    const abort = new AbortController()
    setStreaming(true)
    ;(async () => {
      try {
        const response = await fetch(urlOf(current), { headers: { Accept: 'text/event-stream' }, credentials: 'include', signal: abort.signal })
        if (!response.ok || !response.body) {
          setError((await streamFailure(response, 'The PM dashboard could not be loaded')).message)
          return
        }
        await readSse(response.body, (event, payload) => {
          if (event === 'section') {
            const { section, data } = payload as { section: keyof PmDashboardSections; data: never }
            setSections((previous) => ({ ...previous, [section]: data }))
          } else if (event === 'failure') {
            setError((payload as { message?: string }).message ?? 'The PM dashboard could not be loaded')
          }
        })
      } catch (cause) {
        if (!abort.signal.aborted) setError((cause as Error).message || 'The PM dashboard could not be loaded')
      } finally {
        // An aborted stream belongs to the newer one, which keeps the flag
        if (!abort.signal.aborted) setStreaming(false)
      }
    })()
    return () => abort.abort()
  }, [key, reloads])

  const timer = useRef<ReturnType<typeof setTimeout>>()
  const refresh = useCallback(() => {
    if (!latest.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      keep.current = true
      setReloads((count) => count + 1)
    }, REFRESH_DELAY_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  useRealtime('profit.settlement', refresh)
  useRealtime('profit.pm-dashboard', refresh)

  const reload = useCallback(() => setReloads((count) => count + 1), [])
  return { sections, streaming, error, reload }
}
