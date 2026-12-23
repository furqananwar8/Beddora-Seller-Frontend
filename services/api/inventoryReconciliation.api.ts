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
  /** The countries of the marketplaces its orders came from. */
  countries: string[]
  oldestPendingDays: number | null
  days: Array<ReconciliationTotals & { day: string }>
}

export interface ReconciliationPage extends Page<ReconciliationRow> {
  /** Every matching row added up, not only this page. */
  totals: ReconciliationTotals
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

/** A cancelled order line that still left the warehouse; quantities are warehouse units. */
export interface CancelledShipment {
  channel: string
  market: string
  orderId: string
  day: string
  sku: string
  channelShipped: number
  scanned: number
  returned: number
  missing: number
}

export type OrderEntryKind = 'scanned' | 'pending'

export interface OrderEntry {
  market: string
  orderId: string
  orderDay: string
  expected: number | null
  scanned: number
  pending: number
  fromSheet: boolean
}

export interface OrderEntriesPage extends Page<OrderEntry> {
  totals: { units: number }
}

export interface OrderEntriesParams extends Range {
  channel: string
  sku: string
  kind: OrderEntryKind
  /** Narrows to the order days of one line of the day breakdown. */
  dayFrom?: string
  dayTo?: string
}

export interface RefundHistoryPage extends Page<RefundEntry> {
  totals: { units: number; restocked: number; damaged: number; pending: number }
}

export interface SkuOptions {
  channelSkus: string[]
  mappedSkus: string[]
}

interface Range {
  /** Order days, YYYY-MM-DD, both included. */
  from: string
  to: string
  /** Comma-separated marketplace countries; left out means all. */
  countries?: string
  page: number
  limit: number
}

export interface ReconciliationParams extends Range {
  /** Comma-separated; left out means all. */
  channels?: string
  status?: string
  search?: string
  /** One SKU per line; left out means all. */
  skus?: string
  mappedSkus?: string
}

export interface RefundHistoryParams extends Range {
  channel: string
  sku: string
  status?: ReturnStatus
  search?: string
}

export const inventoryReconciliationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReconciliation: builder.query<ReconciliationPage, ReconciliationParams>({
      query: (params) => ({ url: '/inventory/reconciliation', params }),
      providesTags: ['Inventory'],
    }),
    getReconciliationChannels: builder.query<Array<{ id: string; label: string }>, void>({
      query: () => '/inventory/reconciliation/channels',
      transformResponse: (response: { data: Array<{ id: string; label: string }> }) => response.data,
    }),
    getReconciliationSkuOptions: builder.query<SkuOptions, { from: string; to: string; countries?: string; channels?: string }>({
      query: (params) => ({ url: '/inventory/reconciliation/sku-options', params }),
      transformResponse: (response: { data: SkuOptions }) => response.data,
      providesTags: ['Inventory'],
    }),
    getReconciliationCancelledShipments: builder.query<CancelledShipment[], { from: string; to: string; countries?: string; channels?: string }>({
      query: (params) => ({ url: '/inventory/reconciliation/cancelled-shipments', params }),
      transformResponse: (response: { data: CancelledShipment[] }) => response.data,
      providesTags: ['Inventory'],
    }),
    getReconciliationOrders: builder.query<OrderEntriesPage, OrderEntriesParams>({
      query: (params) => ({ url: '/inventory/reconciliation/orders', params }),
      providesTags: ['Inventory'],
    }),
    getReconciliationRefunds: builder.query<RefundHistoryPage, RefundHistoryParams>({
      query: (params) => ({ url: '/inventory/reconciliation/refunds', params }),
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetReconciliationQuery, useGetReconciliationChannelsQuery, useGetReconciliationRefundsQuery, useGetReconciliationSkuOptionsQuery, useGetReconciliationCancelledShipmentsQuery, useGetReconciliationOrdersQuery } = inventoryReconciliationApi
