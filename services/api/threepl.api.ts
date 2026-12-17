import { baseApi } from './baseApi'
import { Envelope, unwrap } from './finance.api'

export type ThreePlBudgetState = 'NORMAL' | 'WATCH' | 'BLOCKED' | 'HARD_STOP'

/** The month's quota position (Settings > Thrive 3PL stats). Soft cap blocks the chain, hard cap blocks everything. */
export interface ThreePlBudget {
  month: string
  used: number
  softCap: number
  hardCap: number
  quota: number
  leftSoft: number
  leftHard: number
  today: number
  dailyBudget: number
  daysLeft: number
  paceDelta: number
  state: ThreePlBudgetState
  resetsOn: string
}

export interface ThreePlJob {
  key: string
  label: string
  endpoint: string
  kind: 'scheduled' | 'manual'
  implemented: boolean
  enabled: boolean
  locked: boolean
  /** Minutes between runs; null = manual only. */
  intervalMinutes: number | null
  callsPerRun: number
  runsPerDay: number
  callsPerDay: number
  nextRunAt: string | null
  lastRunAt: string | null
  lastStatus: string | null
  lastCalls: number | null
  overrideRemaining: number
  overrideReason: string | null
  version: number
}

/** One attempt to call the 3PL: sent, or refused by the gate (count 0). */
export interface ThreePlCall {
  id: number
  at: string
  month: string
  jobKey: string | null
  trigger: 'schedule' | 'manual' | 'correction'
  method: string
  path: string
  status: number | null
  ok: boolean
  durationMs: number | null
  outcome: string
  count: number
  usedAfter: number
  note: string | null
}

export interface ThreePlSummary {
  budget: ThreePlBudget
  jobs: ThreePlJob[]
  calls: ThreePlCall[]
  /** False while the 3PL keys are not set: nothing runs, the screen still works. */
  configured: boolean
}

export interface ThreePlScheduleChange {
  jobKey: string
  /** Minutes between runs; null stops scheduling. Left out = unchanged. */
  intervalMinutes?: number | null
  enabled?: boolean
  locked?: boolean
}

export interface ThreePlPlan {
  jobs: Array<{ key: string; intervalMinutes: number | null; enabled: boolean; locked: boolean; callsPerRun: number; callsPerDay: number; runsPerDay: number }>
  spare: number
  dailyBudget: number
  requestedCallsPerDay: number
  grantedCallsPerDay: number
  feasible: boolean
}

/** An order the 3PL shipped (Shipping > Thrive Orders); a line is mapped once its Thrive SKU is bound on the SKU Mapping screen. */
export interface ThreePlOrder {
  orderId: number
  referenceNum: string | null
  carrier: string | null
  trackingNumber: string | null
  processDate: string | null
  /** The sales channel that holds this order's reference (null when none of ours does). */
  channel: { id: string; label: string } | null
  /** The integration the order came into the 3PL through. */
  importChannelName: string | null
  poNum: string | null
  carrierService: string | null
  placedAt: string | null
  shipToName: string | null
  shipToCity: string | null
  shipToState: string | null
  shipToCountry: string | null
  items: Array<{ sku: string; qty: number; mapped: boolean }>
}

/** One order with the whole document the 3PL returned (contacts, packages, billing, saved elements, per-line prices). */
export interface ThreePlOrderDetail extends ThreePlOrder {
  notes: string | null
  shippingNotes: string | null
  description: string | null
  externalId: string | null
  shipToCompany: string | null
  shipToZip: string | null
  totalWeight: number | null
  details: Record<string, any> | null
}

export interface ThreePlOrdersPage {
  data: ThreePlOrder[]
  totalRecords: number
  page: number
  limit: number
  totalPages: number
}

export const threePlApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getThreePlStats: builder.query<ThreePlSummary, void>({
      query: () => '/threepl/stats/summary',
      transformResponse: (response: Envelope<ThreePlSummary>) => unwrap(response),
      providesTags: ['ThreePlStats'],
    }),
    getThreePlOrders: builder.query<ThreePlOrdersPage, { search?: string; channels?: string; page: number; limit: number }>({
      query: (params) => ({ url: '/threepl/orders', params }),
      transformResponse: (response: Envelope<ThreePlOrdersPage>) => unwrap(response),
      providesTags: ['ThreePlStats'],
    }),
    getThreePlOrderChannels: builder.query<Array<{ id: string; label: string }>, void>({
      query: () => '/threepl/orders/channels',
      transformResponse: (response: Envelope<Array<{ id: string; label: string }>>) => unwrap(response),
    }),
    getThreePlOrder: builder.query<ThreePlOrderDetail, number>({
      query: (orderId) => `/threepl/orders/${orderId}`,
      transformResponse: (response: Envelope<ThreePlOrderDetail>) => unwrap(response),
    }),
    previewThreePlSchedule: builder.mutation<ThreePlPlan, ThreePlScheduleChange>({
      query: (body) => ({ url: '/threepl/stats/jobs/plan', method: 'POST', body }),
      transformResponse: (response: Envelope<ThreePlPlan>) => unwrap(response),
    }),
    saveThreePlSchedule: builder.mutation<ThreePlJob[], ThreePlScheduleChange & { version: number }>({
      query: ({ jobKey, ...body }) => ({ url: `/threepl/stats/jobs/${jobKey}`, method: 'PUT', body }),
      transformResponse: (response: Envelope<ThreePlJob[]>) => unwrap(response),
      invalidatesTags: ['ThreePlStats'],
    }),
    /** Pulls Shipped orders for a date range (whole days, yyyy-MM-dd): older orders the schedule's window no longer reaches. */
    pullThreePlOrders: builder.mutation<{ queued: string }, { from: string; to: string }>({
      query: (body) => ({ url: '/threepl/stats/jobs/orders/run', method: 'POST', body }),
    }),
    runThreePlJob: builder.mutation<{ queued: string }, string>({
      query: (jobKey) => ({ url: `/threepl/stats/jobs/${jobKey}/run`, method: 'POST' }),
      transformResponse: (response: Envelope<{ queued: string }>) => unwrap(response),
    }),
    grantThreePlOverride: builder.mutation<ThreePlJob[], { jobKeys: string[]; calls: number; reason: string }>({
      query: (body) => ({ url: '/threepl/stats/overrides', method: 'POST', body }),
      transformResponse: (response: Envelope<ThreePlJob[]>) => unwrap(response),
      invalidatesTags: ['ThreePlStats'],
    }),
    revokeThreePlOverride: builder.mutation<ThreePlJob[], string>({
      query: (jobKey) => ({ url: `/threepl/stats/overrides/${jobKey}`, method: 'DELETE' }),
      transformResponse: (response: Envelope<ThreePlJob[]>) => unwrap(response),
      invalidatesTags: ['ThreePlStats'],
    }),
    changeThreePlSoftCap: builder.mutation<ThreePlBudget, number>({
      query: (softCap) => ({ url: '/threepl/stats/settings/soft-cap', method: 'PUT', body: { softCap } }),
      transformResponse: (response: Envelope<ThreePlBudget>) => unwrap(response),
      invalidatesTags: ['ThreePlStats'],
    }),
    adjustThreePlUsage: builder.mutation<ThreePlBudget, { calls: number; note: string }>({
      query: (body) => ({ url: '/threepl/stats/usage/adjust', method: 'POST', body }),
      transformResponse: (response: Envelope<ThreePlBudget>) => unwrap(response),
      invalidatesTags: ['ThreePlStats'],
    }),
  }),
})

export const {
  useGetThreePlStatsQuery,
  useGetThreePlOrdersQuery,
  useGetThreePlOrderChannelsQuery,
  useGetThreePlOrderQuery,
  usePreviewThreePlScheduleMutation,
  useSaveThreePlScheduleMutation,
  useRunThreePlJobMutation,
  usePullThreePlOrdersMutation,
  useGrantThreePlOverrideMutation,
  useRevokeThreePlOverrideMutation,
  useAdjustThreePlUsageMutation,
  useChangeThreePlSoftCapMutation,
} = threePlApi
