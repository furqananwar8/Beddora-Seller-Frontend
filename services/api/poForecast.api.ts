import { baseApi } from './baseApi'
import { unwrap } from './finance.api'

export type ForecastLevel = 'red' | 'amber' | 'green'

export interface ForecastVerdict {
  level: ForecastLevel
  roi: number
  cashBackDays: number | null
  reasons: string[]
}

export interface ForecastTotals {
  units: number
  gross: number
  ret: number
  net: number
  comm: number
  fba: number
  mkt: number
  stor: number
  aged: number
  unsold: number
  prod: number
  fd: number
  ib: number
  fixed: number
  qty: number
  landed: number
  invest: number
  profit: number
  tax: number
  after: number
}

export interface ForecastLineRow {
  sku: number
  code: string
  isNew: boolean
  est: boolean
  units: number
  unit: number
  sellPrice: number
  net: number
  profit: number
  roi: number
  breakEven: number | null
  first: string | null
  last: string | null
}

/** One number the forecast used and where it came from; `level` says how far to trust it. */
export interface ForecastFact {
  label: string
  value: string
  level: 'page' | 'calc' | 'est' | 'plan'
  source: string
}

export interface ForecastScenarioRow {
  name: string
  profit: number
  roi: number
  cashBack: string | null
}

export interface PoForecast {
  poId: number
  poNo: string
  covered: true
  ready: true
  verdict: ForecastVerdict
  policy: { minRoi: number; minProfit: number; minPerUnit: number; maxPay: number }
  totals: ForecastTotals
  peakCash: number
  timeline: { payAdvance: string; goodsReady: string; shipped: string; port: string; onSale: string; cashBack: string | null; soldOutBy: string | null }
  lines: ForecastLineRow[]
  months: { month: string; in: number; out: number; cum: number }[]
  scenarios: ForecastScenarioRow[]
  inputs: { shared: ForecastFact[]; skus: { sku: number; code: string; facts: ForecastFact[] }[] }
  company: { bankCash: number; lowest: number; lowestOn: string | null }
}

/** A PO the forecast cannot run for yet (what is missing, in plain words), or one it does not cover. */
export interface ForecastIssue {
  text: string
  /** Set when a launch plan for this product would fix it. */
  productId?: number
}

export type PoForecastResponse = PoForecast | { poId: number; poNo: string; covered: true; ready: false; issues: ForecastIssue[] } | { poId: number; poNo: string; covered: false; reason: string }

export type ForecastOverviewRow =
  | { poId: number; poNo: string; supplier: string; status: string; units: number; ready: true; level: ForecastLevel; roi: number; invest: number; profit: number; cashBack: string | null }
  | { poId: number; poNo: string; supplier: string; status: string; units: number; ready: false; issues: ForecastIssue[] }

export interface ForecastOverview {
  pos: ForecastOverviewRow[]
  company: { bankCash: number; lowest: number; lowestOn: string | null }
}

export interface PoForecastSettings {
  minRoi: number
  minProfit: number
  minPerUnit: number
  maxPay: number
  r1: number
  r2: number
  bankCash: number
  lag: number
  rts: number
  transit: number
  p2f: number
  fixedPerPo: number
  freightPerCbm: number
  dutyPct: number
  commissionPct: number
  returnPct: number
  marketingPct: number
  fbaFee: number
  fbaShip: number
  storageRateOff: number
  storageRateOn: number
  taxPct: number
}

export interface LaunchPlan {
  productId: number
  competitor: string | null
  compPrice: string | null
  compSales: number | null
  price: string
  salesPerMonth: number
  fbaFee: string
  marketingPct: string
}

export type LaunchPlanInput = {
  competitor?: string | null
  compPrice?: number | null
  compSales?: number | null
  price: number
  salesPerMonth: number
  fbaFee: number
  marketingPct: number
}

export const poForecastApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getPoForecast: b.query<PoForecastResponse, number>({
      query: (poId) => `/procurement/po-forecast/purchase-orders/${poId}`,
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders'],
    }),
    getPoForecastOverview: b.query<ForecastOverview, void>({
      query: () => '/procurement/po-forecast/overview',
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders'],
    }),
    getPoForecastSettings: b.query<PoForecastSettings, void>({
      query: () => '/procurement/po-forecast/settings',
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders'],
    }),
    savePoForecastSettings: b.mutation<PoForecastSettings, PoForecastSettings>({
      query: (body) => ({ url: '/procurement/po-forecast/settings', method: 'PUT', body }),
      transformResponse: unwrap,
      invalidatesTags: ['ProcurementPurchaseOrders'],
    }),
    getLaunchPlan: b.query<LaunchPlan | null, number>({
      query: (productId) => `/procurement/po-forecast/launch-plans/${productId}`,
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders'],
    }),
    saveLaunchPlan: b.mutation<LaunchPlan, { productId: number; body: LaunchPlanInput }>({
      query: ({ productId, body }) => ({ url: `/procurement/po-forecast/launch-plans/${productId}`, method: 'PUT', body }),
      transformResponse: unwrap,
      invalidatesTags: ['ProcurementPurchaseOrders'],
    }),
  }),
})

export const {
  useGetPoForecastQuery,
  useGetPoForecastOverviewQuery,
  useGetPoForecastSettingsQuery,
  useSavePoForecastSettingsMutation,
  useGetLaunchPlanQuery,
  useSaveLaunchPlanMutation,
} = poForecastApi
