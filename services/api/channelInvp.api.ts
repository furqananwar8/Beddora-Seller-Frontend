import { baseApi } from './baseApi'
import { Page } from './finance.api'
import { csv } from './queryParams'

export type InvpChannel = 'amazon' | 'shopify' | 'walmart' | 'temu'
export type InvpChannelFilter = 'all' | InvpChannel
export type InvpMarketplace = 'CA' | 'US' | 'MX'
/** How long the stock lasts against the 30-day clearance target. */
export type CoverLevel = 'FINISHED' | 'NEAR_END' | 'HEALTHY' | 'HIGH' | 'EXCESS'

export interface InvpProjectionCell {
  date: string
  totalInventory: number
  /** Container units that started their journey in the column (today: everything on its way now). */
  inTransit: number
  /** PO units not in a container yet that are due in the column (today: everything due or overdue). */
  onOrder: number
  /** null when nothing sells. */
  daysOfCover: number | null
  level: CoverLevel
}

export interface InvpRow {
  product: { id: number; sku: string; name: string }
  asins: string[]
  stock: { warehouse: number; platform: number; shipping: number; onOrder: number }
  sales: { daily: number; potential: number; projected: number; growth: number; potentialEdited: boolean }
  projection: InvpProjectionCell[]
}

export interface BreakdownEntry {
  date: string | null
  label: string
  quantity: number
  detail: string | null
}
export interface BreakdownSection {
  total: number
  entries: BreakdownEntry[]
}
export interface BreakdownPo {
  label: string
  supplier: string
  status: string
  destination: InvpMarketplace
  expected: string
  ordered: number
  inContainers: Array<{ container: string; status: string; units: number }>
  counted: number
}
/** The entries behind one SKU's figures. */
export interface InvpBreakdown {
  product: { id: number; sku: string; name: string }
  asOf: string
  stock: { warehouse: BreakdownSection; platform: BreakdownSection; shipping: BreakdownSection }
  containers: BreakdownSection & { delivered: BreakdownEntry[] }
  purchaseOrders: { total: number; orders: BreakdownPo[]; note: string }
}

export interface InvpReport extends Page<InvpRow> {
  asOf: string
  weeks: string[]
  thresholds: { nearEnd: number; healthy: number; target: number }
}

export interface InvpParams {
  channel: InvpChannelFilter
  marketplaces?: InvpMarketplace[]
  search?: string
  /** Growth in percent for every SKU; left out, each SKU's own month-on-month growth. */
  growth?: number
  /** Potential daily sale typed over a SKU's own, by product id. */
  potentials?: Record<number, number>
  page: number
  limit: number
}

const params = ({ marketplaces, search, potentials, ...rest }: InvpParams) => ({
  ...rest,
  marketplaces: csv(marketplaces),
  search: search || undefined,
  potentials: csv(Object.entries(potentials ?? {}).map(([id, units]) => `${id}:${units}`)),
})

export const channelInvpApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getChannelInvp: builder.query<InvpReport, InvpParams>({
      query: (query) => ({ url: '/inventory/channel-invp', params: params(query) }),
      providesTags: ['Inventory'],
    }),
    getChannelInvpBreakdown: builder.query<InvpBreakdown, { productId: number; channel: InvpChannelFilter; marketplaces?: InvpMarketplace[] }>({
      query: ({ productId, channel, marketplaces }) => ({ url: `/inventory/channel-invp/${productId}/breakdown`, params: { channel, marketplaces: csv(marketplaces) } }),
      transformResponse: (response: { data: InvpBreakdown }) => response.data,
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetChannelInvpQuery, useGetChannelInvpBreakdownQuery } = channelInvpApi
