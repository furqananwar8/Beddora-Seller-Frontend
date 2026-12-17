import { baseApi } from './baseApi'
import type { ProductPlatform } from './procurement.api'
import { Page } from './finance.api'

/** Available-stock columns, in screen order; together they make the total available units. */
export type StockColumn = 'canada' | 'usa' | 'thirdParty' | 'own' | 'returns' | 'damaged'
export type StockFilter = 'all' | 'in-stock' | 'out-of-stock'

export interface WarehouseInventoryRow {
  product: { id: number; sku: string; name: string; upc: string | null; platform: ProductPlatform }
  asins: string[]
  /** A 3PL SKU no product holds or has bound: only its 3PL stock is shown. */
  unmatched?: true
  /** Units per column; null while that stock is not kept yet. */
  stock: Record<StockColumn, number | null>
  totalAvailable: number
  inTransit: number
  totalPipeline: number
  /** COGS landed cost of one unit. */
  landedCost: { cad: number; usd: number }
  /** Pipeline units at the CAD landed cost. */
  costCad: number
  /** Samples received for this SKU: information only, never part of stock, pipeline or cost. */
  samples: number
  /** Units that came up short on signed container receipts: history only, never part of stock, pipeline or cost. */
  short: number
}

export interface WarehouseInventoryReport extends Page<WarehouseInventoryRow> {
  asOf: string
  tracked: Record<StockColumn, boolean>
}

/** One time damaged or returned units were added for a SKU, and the screen they were scanned on. */
export interface WarehouseEntry {
  id: string
  at: string
  units: number
  screen: string
  ref: string | null
  direction: 'IN' | 'OUT' | null
  session: string | null
  /** The scan session's id, for opening its details. */
  sessionId: number | null
  /** A damaged return is in both histories: which other history lists the same unit. */
  linked: 'return' | 'damaged' | null
  /** The record behind the entry (container, shipment or order), for opening it. */
  record: { type: 'container' | 'shipment' | 'order'; id: string } | null
  by: string | null
  note: string | null
  /** Units a receiver counted beyond the packaging list and confirmed. */
  tag?: 'excess'
  /** A line standing for a whole count (the total's breakdown): the history that lists what makes it up. */
  opens?: WarehouseEntryKind | null
  /** Set on the entries of units that came up short (our warehouse history): what the packaging list expected and what the receipt counted. */
  short?: { expected: number; received: number; damaged: number; packagingList: { id: number; label: string }; purchaseOrder: { id: number; label: string } }
}

/** What a history's footer adds up over every matching entry, not only the page shown. */
export interface WarehouseEntryTotals {
  units: number
  /** Our warehouse history: units that came up short over the same entries; not part of `units`. */
  short?: number
}

export interface WarehouseEntriesPage extends Page<WarehouseEntry> {
  totals: WarehouseEntryTotals
}

export interface WarehouseEntriesParams {
  productId: number
  kind: WarehouseEntryKind
  page: number
  limit: number
  /** ISO bounds of the date range; none means all time. */
  from?: string
  to?: string
  search?: string
  /** Our warehouse history only: received units, short units, or both. */
  entry?: WarehouseEntryChoice
}

/** Which entries of our warehouse history to list. */
export type WarehouseEntryChoice = 'all' | 'received' | 'short'

/** The counts that open a history: our warehouse, returns, damaged, what a platform holds, what is on its way, the total available. */
export type WarehouseEntryKind = 'units' | 'damaged' | 'return' | 'platform-ca' | 'platform-us' | 'in-transit' | 'total' | 'pipeline'

export interface WarehouseInventoryParams {
  /** YYYY-MM-DD; today when left out. */
  asOf?: string
  stock: StockFilter
  /** Brands to show; none means all. */
  brands?: ProductPlatform[]
  search?: string
  page: number
  limit: number
}

export const warehouseInventoryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWarehouseInventory: builder.query<WarehouseInventoryReport, WarehouseInventoryParams>({
      query: ({ search, asOf, brands, ...rest }) => ({ url: '/inventory/warehouse-inventory', params: { ...rest, asOf: asOf || undefined, search: search || undefined, brands: brands?.length ? brands.join(',') : undefined } }),
      providesTags: ['Inventory'],
    }),
    getWarehouseEntries: builder.query<WarehouseEntriesPage, WarehouseEntriesParams>({
      query: ({ productId, search, ...rest }) => ({ url: `/inventory/warehouse-inventory/${productId}/entries`, params: { ...rest, search: search || undefined } }),
      providesTags: ['Inventory'],
    }),
  }),
})

export const { useGetWarehouseInventoryQuery, useGetWarehouseEntriesQuery } = warehouseInventoryApi
