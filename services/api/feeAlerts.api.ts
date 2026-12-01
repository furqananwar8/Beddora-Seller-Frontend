import type { FeeChangeDetail, FeeChangeListParams, FeeChangeRow, FeeScope, FeeStatus, FeeSummary } from '@/features/alerts/fees/types'
import { baseApi } from './baseApi'
import { Envelope, Page, unwrap } from './finance.api'
import { csv } from './queryParams'

const scopeParams = ({ countries, feeTypes, from, to }: FeeScope) => ({ countries: csv(countries), feeTypes: csv(feeTypes), from, to })

/** Alerts › Fees: Amazon fee increases per SKU. */
export const feeAlertsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFeeSummary: builder.query<FeeSummary, FeeScope>({
      query: (scope) => ({ url: '/alerts/fees/summary', params: scopeParams(scope) }),
      transformResponse: (response: Envelope<FeeSummary>) => unwrap(response),
      providesTags: ['FeeAlerts'],
    }),
    getFeeChanges: builder.query<Page<FeeChangeRow>, FeeChangeListParams>({
      query: ({ page, limit, search, statuses, ...scope }) => ({ url: '/alerts/fees', params: { page, limit, search: search || undefined, statuses: csv(statuses), ...scopeParams(scope) } }),
      providesTags: ['FeeAlerts'],
    }),
    getFeeChange: builder.query<FeeChangeDetail, number>({
      query: (id) => `/alerts/fees/${id}`,
      transformResponse: (response: Envelope<FeeChangeDetail>) => unwrap(response),
      providesTags: ['FeeAlerts'],
    }),
    updateFeeChange: builder.mutation<FeeChangeRow, { id: number; status?: FeeStatus; note?: string | null }>({
      query: ({ id, ...body }) => ({ url: `/alerts/fees/${id}`, method: 'PATCH', body }),
      transformResponse: (response: Envelope<FeeChangeRow>) => unwrap(response),
      invalidatesTags: ['FeeAlerts'],
    }),
  }),
})

export const { useGetFeeSummaryQuery, useGetFeeChangesQuery, useGetFeeChangeQuery, useUpdateFeeChangeMutation } = feeAlertsApi
