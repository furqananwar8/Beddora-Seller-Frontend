import { baseApi } from './baseApi'
import { unwrap } from './finance.api'

export type SkuChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'APPLIED' | 'CANCELLED'

export interface SkuChangeRequest {
  id: number
  channel: string
  market: string
  orderId: string
  lineNumber: string
  fromSku: string
  toSku: string | null
  reason: string
  status: SkuChangeStatus
  decisionNote: string | null
  createdAt: string
  decidedAt: string | null
  appliedAt: string | null
  requestedBy: { id: number; name: string } | null
  decidedBy: { id: number; name: string } | null
  files: Array<{ id: number; originalName: string; mimeType: string; sizeBytes: number }>
  /** What the signed-in user may do with it now. */
  can: { decide: boolean; apply: boolean; cancel: boolean }
}

export type SkuChangeQueueStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface SkuChangeOption {
  sku: string
  title: string | null
  marketplace: string
}

const BASE = '/shipping/sku-change-requests'

export const skuChangeFileUrl = (fileId: number) => `${BASE}/files/${fileId}`

/** Shipping > Orders: asking to change a line's SKU, the approvers' decision, and the change itself. */
export const skuChangeApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    /** The open and applied requests of the orders on screen (`channel|market|orderId`, comma separated). */
    getSkuChanges: b.query<SkuChangeRequest[], string>({
      query: (orders) => ({ url: BASE, params: { orders } }),
      transformResponse: unwrap,
      providesTags: ['SkuChangeRequests'],
    }),
    /** The approvers' screen: what waits for the signed-in person, or what was decided. */
    getSkuChangeQueue: b.query<SkuChangeRequest[], SkuChangeQueueStatus>({
      query: (status) => ({ url: `${BASE}/queue`, params: { status } }),
      transformResponse: unwrap,
      providesTags: ['SkuChangeRequests'],
    }),
    getSkuChange: b.query<SkuChangeRequest, number>({
      query: (id) => `${BASE}/${id}`,
      transformResponse: unwrap,
      providesTags: ['SkuChangeRequests'],
    }),
    /** The channel listings of the order's channel and marketplace only. */
    searchSkuChangeOptions: b.query<SkuChangeOption[], { channel: string; market: string; search: string }>({
      query: (params) => ({ url: `${BASE}/skus`, params: { ...params, search: params.search || undefined } }),
      transformResponse: unwrap,
    }),
    requestSkuChange: b.mutation<SkuChangeRequest, FormData>({
      query: (body) => ({ url: BASE, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['SkuChangeRequests'],
    }),
    decideSkuChange: b.mutation<SkuChangeRequest, { id: number; outcome: 'approve' | 'reject'; note?: string }>({
      query: ({ id, outcome, note }) => ({ url: `${BASE}/${id}/${outcome}`, method: 'POST', body: { note: note || undefined } }),
      transformResponse: unwrap,
      invalidatesTags: ['SkuChangeRequests'],
    }),
    applySkuChange: b.mutation<SkuChangeRequest, { id: number; toSku: string }>({
      query: ({ id, toSku }) => ({ url: `${BASE}/${id}/apply`, method: 'POST', body: { toSku } }),
      transformResponse: unwrap,
      invalidatesTags: ['SkuChangeRequests', 'ShippingChannelOrders'],
    }),
    cancelSkuChange: b.mutation<SkuChangeRequest, number>({
      query: (id) => ({ url: `${BASE}/${id}/cancel`, method: 'POST' }),
      transformResponse: unwrap,
      invalidatesTags: ['SkuChangeRequests'],
    }),
  }),
})

export const {
  useGetSkuChangesQuery,
  useGetSkuChangeQueueQuery,
  useGetSkuChangeQuery,
  useSearchSkuChangeOptionsQuery,
  useRequestSkuChangeMutation,
  useDecideSkuChangeMutation,
  useApplySkuChangeMutation,
  useCancelSkuChangeMutation,
} = skuChangeApi
