import type { ImportSummary, ManualOrderChannelInfo, ManualOrderImport } from '@/features/shipping/manual-orders/types'
import { baseApi } from './baseApi'
import { unwrap, type Page } from './finance.api'

export const manualOrderTemplateUrl = (importId: number) => `/shipping/manual-orders/imports/${importId}/mapping-template`

const form = (fields: Record<string, string>, files: Array<[string, File]>) => {
  const body = new FormData()
  Object.entries(fields).forEach(([key, value]) => body.append(key, value))
  files.forEach(([key, file]) => body.append(key, file))
  return body
}

/** Shipping > Manual Orders: an import is saved on the server and followed over realtime, so any screen shows its current step. */
export const manualOrdersApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getManualOrderChannels: b.query<ManualOrderChannelInfo[], void>({
      query: () => '/shipping/manual-orders/channels',
      transformResponse: unwrap,
      keepUnusedDataFor: 600,
    }),
    /** The channel's latest import that was not dismissed: running, waiting for the user, or finished. */
    getCurrentManualOrderImport: b.query<{ import: ManualOrderImport | null }, string>({
      query: (channel) => ({ url: '/shipping/manual-orders/imports/current', params: { channel } }),
      transformResponse: unwrap,
      providesTags: ['ShippingManualOrderImports'],
    }),
    /** The history of imports (finished, running or failed), newest first. */
    getManualOrderImports: b.query<Page<ImportSummary>, { page: number; limit: number }>({
      query: (params) => ({ url: '/shipping/manual-orders/imports', params }),
      providesTags: ['ShippingManualOrderImports'],
    }),
    getManualOrderImport: b.query<ManualOrderImport, number>({
      query: (id) => `/shipping/manual-orders/imports/${id}`,
      transformResponse: unwrap,
      providesTags: ['ShippingManualOrderImports'],
    }),
    startManualOrderImport: b.mutation<ManualOrderImport, { channel: string; files: File[] }>({
      query: ({ channel, files }) => ({ url: '/shipping/manual-orders/imports', method: 'POST', body: form({ channel }, files.map((file) => ['files', file])) }),
      transformResponse: unwrap,
      invalidatesTags: ['ShippingManualOrderImports'],
    }),
    uploadManualOrderMapping: b.mutation<ManualOrderImport, { id: number; file: File }>({
      query: ({ id, file }) => ({ url: `/shipping/manual-orders/imports/${id}/mapping`, method: 'POST', body: form({}, [['file', file]]) }),
      transformResponse: unwrap,
      invalidatesTags: ['ShippingManualOrderImports'],
    }),
    /** Re-checks the import against the SKU Mapping screen, after SKUs were bound there. */
    refreshManualOrderImport: b.mutation<ManualOrderImport, number>({
      query: (id) => ({ url: `/shipping/manual-orders/imports/${id}/refresh`, method: 'POST' }),
      transformResponse: unwrap,
      invalidatesTags: ['ShippingManualOrderImports'],
    }),
    createManualOrders: b.mutation<ManualOrderImport, number>({
      query: (id) => ({ url: `/shipping/manual-orders/imports/${id}/create`, method: 'POST' }),
      transformResponse: unwrap,
      invalidatesTags: ['ShippingManualOrderImports', 'ShippingChannelOrders'],
    }),
    /** Deletes an import; a finished one is undone, its orders leave Shipping > Orders. */
    discardManualOrderImport: b.mutation<{ deleted: boolean }, number>({
      query: (id) => ({ url: `/shipping/manual-orders/imports/${id}`, method: 'DELETE' }),
      transformResponse: unwrap,
      invalidatesTags: ['ShippingManualOrderImports', 'ShippingChannelOrders'],
    }),
  }),
})

export const {
  useGetManualOrderChannelsQuery,
  useGetCurrentManualOrderImportQuery,
  useGetManualOrderImportsQuery,
  useGetManualOrderImportQuery,
  useStartManualOrderImportMutation,
  useUploadManualOrderMappingMutation,
  useRefreshManualOrderImportMutation,
  useCreateManualOrdersMutation,
  useDiscardManualOrderImportMutation,
} = manualOrdersApi
