import { baseApi } from './baseApi'
import { Page } from './finance.api'

export type ReconciliationStatus = 'mismatch' | 'oldPending' | 'unmapped'
export type ReturnStatus = 'RESTOCKED' | 'DAMAGED' | 'PENDING'

export interface ReconciliationTotals {
  orders: number
  /** Null while the channel SKU is unmapped. */
  expected: number | null
  scanned: number
  scannedOrders: number
  pending: number
  pendingOrders: number
  /** Null when the channel's refunds are not stored. */
  refunded: number | null
  returned: number
  difference: number | null
}

export interface ReconciliationRow extends ReconciliationTotals {
  channel: string
  sku: string
  productName: string | null
  mapped: Array<{ sku: string; productId: number }>
  oldestPendingDays: number | null
  days: Array<ReconciliationTotals & { day: string }>
}

export interface RefundEntry {
  orderId: string
  orderDay: string
  date: string
  refundId: string
  reason: string | null
  quantity: number
  status: ReturnStatus
}

export interface RefundHistoryPage extends Page<RefundEntry> {
  totals: { units: number; restocked: number; damaged: number; pending: number }
}

interface Range {
  /** Order days, YYYY-MM-DD, both included. */
  from: string
  to: string
  page: number
  limit: number
}

export interface ReconciliationParams extends Range {
  /** Comma-separated; left out means all. */
  channels?: string
  status?: string
  search?: string
}

export interface RefundHistoryParams extends Range {
  channel: string
  sku: string
  status?: ReturnStatus
  search?: string
}

export const inventoryReconciliationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReconciliation: builder.query<Page<ReconciliationRow>, ReconciliationParams>({
      query: (params) => ({ url: '/inventory/reconciliation', params }),
      providesTags: ['Inventory'],
    }),
    getReconciliationChannels: builder.query<Array<{ id: string; label: string }>, void>({
      query: () => '/inventory/reconciliation/channels',
      transformResponse: (response: { data: Array<{ id: string; label: string }> }) => response.data,
    }),
    getReconciliationRefunds: builder.query<RefundHistoryPage, RefundHistoryParams>({
      query: (params) => ({ url: '/inventory/reconciliation/refunds', params }),
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetReconciliationQuery, useGetReconciliationChannelsQuery, useGetReconciliationRefundsQuery } = inventoryReconciliationApi
