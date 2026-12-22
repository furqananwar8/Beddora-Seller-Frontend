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

/** What the filters offer: only what has history. */
export interface BacklogFilterOptions {
  skus: string[]
  channels: string[]
}

export interface BacklogHistoryParams {
  /** None means every SKU; the same for channels. */
  skus: string[]
  channels: string[]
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
      query: ({ skus, channels, search, ...rest }) => ({ url: '/inventory/backlog-history', params: { ...rest, skus: skus.length ? skus.join(',') : undefined, channels: channels.length ? channels.join(',') : undefined, search: search || undefined } }),
      providesTags: ['Inventory'],
    }),
    getBacklogFilters: builder.query<BacklogFilterOptions, void>({
      query: () => '/inventory/backlog-history/filters',
      transformResponse: unwrap<BacklogFilterOptions>,
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetBacklogHistoryQuery, useGetBacklogFiltersQuery } = backlogHistoryApi
