import { baseApi } from './baseApi'
import { Page, unwrap } from './finance.api'

/** One outbound or return entry from the old warehouse sheet. */
export interface BacklogEntry {
  id: number
  /** The sheet's own clock, written as UTC. */
  at: string
  sku: string | null
  upc: string
  channel: string
  direction: 'IN' | 'OUT'
  units: number
  trackingNo: string | null
  courier: string | null
}

export interface BacklogHistoryPage extends Page<BacklogEntry> {
  /** Units over every matching entry, not only the page shown. */
  totals: { IN: number; OUT: number }
}

export interface BacklogHistoryParams {
  /** None means every SKU. */
  skus: string[]
  /** YYYY-MM-DD, both included; none means all time. */
  from?: string
  to?: string
  search?: string
  page: number
  limit: number
}

export const backlogHistoryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBacklogHistory: builder.query<BacklogHistoryPage, BacklogHistoryParams>({
      query: ({ skus, search, ...rest }) => ({ url: '/inventory/backlog-history', params: { ...rest, skus: skus.length ? skus.join(',') : undefined, search: search || undefined } }),
      providesTags: ['Inventory'],
    }),
    getBacklogSkus: builder.query<string[], void>({
      query: () => '/inventory/backlog-history/skus',
      transformResponse: unwrap<string[]>,
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetBacklogHistoryQuery, useGetBacklogSkusQuery } = backlogHistoryApi
