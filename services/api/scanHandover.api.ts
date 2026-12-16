import { baseApi } from './baseApi'

export interface HandoverLine {
  sku: string | null
  quantity: number
}

export interface OrderRef {
  market: string
  orderId: string
}

export interface ReadyHandoverOrder extends OrderRef {
  scannedOutAt: string
  /** Set when a tracking was scanned earlier but the order was not grouped. */
  trackingNumber: string | null
  lines: HandoverLine[]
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
    /** Saves the scanned tracking against the order (it shows on Shipping > Orders at once). */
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
  useScanHandoverTrackingMutation,
  useClearHandoverTrackingMutation,
  useConfirmHandoverMutation,
} = scanHandoverApi
