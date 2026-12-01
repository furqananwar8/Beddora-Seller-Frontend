import { baseApi } from './baseApi'
import { csv } from './queryParams'

export type DispatchType = 'INTERCOMPANY_TRANSFER' | 'WHOLESALE_B2B'
export type DispatchStatus = 'PENDING_SHIPMENT' | 'INTRANSIT' | 'SHIPPED'

interface Envelope<T> {
  success: boolean
  data: T
}

interface Page<T> extends Envelope<T[]> {
  totalRecords: number
  page: number
  limit: number
  totalPages: number
}

const unwrap = <T,>(response: Envelope<T>): T => response.data

export interface DispatchListItem {
  id: number
  /** `SD#12` */
  ref: string
  type: DispatchType
  status: DispatchStatus
  /** yyyy-mm-dd */
  dispatchDate: string
  customer: { id: number; name: string }
  warehouse: { id: number; name: string }
  currency: string
  poReference: string | null
  skuCount: number
  totalQuantity: number
  totalCost: number
  isEditable: boolean
}

export interface DispatchLine {
  productId: number
  sku: string | null
  productName: string
  quantity: number
  unitCost: number
  totalCost: number
}

export interface DispatchDetail extends DispatchListItem {
  country: string | null
  province: string | null
  city: string | null
  postalCode: string | null
  address: string | null
  shippedAt: string | null
  createdAt: string
  createdBy: { id: number; name: string | null }
  lines: DispatchLine[]
}

export interface DispatchListParams {
  page: number
  limit: number
  search?: string
  statuses?: DispatchStatus[]
  types?: DispatchType[]
  customerIds?: number[]
  warehouseIds?: number[]
  currencies?: string[]
  from?: string
  to?: string
}

/** What the form sends; `status` is only sent when editing. */
export interface DispatchBody {
  type: DispatchType
  dispatchDate: string
  warehouseId: number
  customerId: number
  currency: string
  poReference: string | null
  country: string | null
  province: string | null
  city: string | null
  postalCode: string | null
  address: string | null
  status?: DispatchStatus
  lines: Array<{ productId: number; quantity: number; unitCost: number }>
}

export const stockDispatchApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getStockDispatches: b.query<Page<DispatchListItem>, DispatchListParams>({
      query: ({ search, statuses, types, customerIds, warehouseIds, currencies, ...rest }) => ({
        url: '/shipping/stock-dispatch',
        params: { ...rest, search: search || undefined, statuses: csv(statuses), types: csv(types), customerIds: csv(customerIds), warehouseIds: csv(warehouseIds), currencies: csv(currencies) },
      }),
      providesTags: ['StockDispatches'],
    }),
    getStockDispatch: b.query<DispatchDetail, number>({
      query: (id) => `/shipping/stock-dispatch/${id}`,
      transformResponse: unwrap,
      providesTags: ['StockDispatches'],
    }),
    createStockDispatch: b.mutation<DispatchDetail, DispatchBody>({
      query: (body) => ({ url: '/shipping/stock-dispatch', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['StockDispatches'],
    }),
    updateStockDispatch: b.mutation<DispatchDetail, { id: number; body: DispatchBody }>({
      query: ({ id, body }) => ({ url: `/shipping/stock-dispatch/${id}`, method: 'PUT', body }),
      transformResponse: unwrap,
      invalidatesTags: ['StockDispatches'],
    }),
    deleteStockDispatch: b.mutation<void, number>({
      query: (id) => ({ url: `/shipping/stock-dispatch/${id}`, method: 'DELETE' }),
      invalidatesTags: ['StockDispatches'],
    }),
  }),
})

export const {
  useGetStockDispatchesQuery,
  useGetStockDispatchQuery,
  useCreateStockDispatchMutation,
  useUpdateStockDispatchMutation,
  useDeleteStockDispatchMutation,
} = stockDispatchApi
