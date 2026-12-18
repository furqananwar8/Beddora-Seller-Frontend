import { baseApi } from './baseApi'

export interface HandoverLine {
  sku: string | null
  quantity: number
}

export interface OrderRef {
  market: string
  orderId: string
}

/** Someone is grouping the order: `expiresInSec` is their countdown; past it the order stays locked until they close their modal. */
export interface OrderHold {
  by: string
  mine: boolean
  expiresInSec: number
}

export interface ClaimResult {
  held: OrderRef[]
  busy: Array<OrderRef & { by: string; expiresInSec: number }>
}

export interface ReadyHandoverOrder extends OrderRef {
  scannedOutAt: string
  /** Set when a tracking was scanned earlier but the order was not grouped. */
  trackingNumber: string | null
  lines: HandoverLine[]
  hold: OrderHold | null
}

export interface HandoverGroup {
  id: number
  reference: string
  createdAt: string
  createdBy: { id: number; name: string }
  signed: boolean
  orders: Array<OrderRef & { trackingNumber: string; lines: HandoverLine[] }>
}

export interface HandoverPage<T> {
  data: T[]
  totalRecords: number
  page: number
  limit: number
  totalPages: number
}

export interface ReadyQuery {
  page: number
  limit: number
  search?: string
  from?: string
  to?: string
  sku?: string
}

export interface GroupsQuery {
  page: number
  limit: number
  search?: string
  from?: string
  to?: string
  /** Comma-separated user ids. */
  createdBy?: string
  signed?: 'signed' | 'unsigned'
}

const BASE = '/shipping/scan-handover'

/** Single-value answers come as `{ success, data }`; lists come flat. */
const unwrap = <T,>(response: { data: T }) => response.data

export const scanHandoverApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReadyHandoverOrders: builder.query<HandoverPage<ReadyHandoverOrder>, ReadyQuery>({
      query: (params) => ({ url: `${BASE}/ready`, params }),
      providesTags: ['ScanHandoverReady'],
    }),
    getHandoverGroups: builder.query<HandoverPage<HandoverGroup>, GroupsQuery>({
      query: (params) => ({ url: `${BASE}/groups`, params }),
      providesTags: ['ScanHandoverGroups'],
    }),
    getHandoverCreators: builder.query<Array<{ id: number; name: string }>, void>({
      query: () => ({ url: `${BASE}/creators` }),
      transformResponse: unwrap,
      providesTags: ['ScanHandoverGroups'],
    }),
    /** Holds the orders for the signed-in user (also the heartbeat that keeps an open modal's hold alive). */
    claimHandoverOrders: builder.mutation<ClaimResult, { orders: OrderRef[] }>({
      query: (body) => ({ url: `${BASE}/claim`, method: 'POST', body }),
      transformResponse: unwrap,
    }),
    releaseHandoverOrders: builder.mutation<null, { orders: OrderRef[] }>({
      query: (body) => ({ url: `${BASE}/release`, method: 'POST', body }),
    }),
    /** Records the scanned tracking for the handover; the order gets it only when the group is confirmed. */
    scanHandoverTracking: builder.mutation<{ trackingNumber: string; carrier: string }, OrderRef & { code: string }>({
      query: (body) => ({ url: `${BASE}/scan`, method: 'POST', body }),
      transformResponse: unwrap,
    }),
    clearHandoverTracking: builder.mutation<{ cleared: number }, { orders: OrderRef[] }>({
      query: (body) => ({ url: `${BASE}/clear`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanHandoverReady'],
    }),
    confirmHandover: builder.mutation<{ id: number; reference: string }, { orders: OrderRef[]; signature?: string }>({
      query: (body) => ({ url: `${BASE}/confirm`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanHandoverReady', 'ScanHandoverGroups'],
    }),
  }),
})

export const {
  useGetReadyHandoverOrdersQuery,
  useGetHandoverGroupsQuery,
  useGetHandoverCreatorsQuery,
  useClaimHandoverOrdersMutation,
  useReleaseHandoverOrdersMutation,
  useScanHandoverTrackingMutation,
  useClearHandoverTrackingMutation,
  useConfirmHandoverMutation,
} = scanHandoverApi
