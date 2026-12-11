import { format } from 'date-fns'
import type { SegmentedOption } from '@/components/segmented-toggle/SegmentedToggle'
import type { ProductPlatform } from '@/services/api/procurement.api'
import type { StockColumn, StockFilter, WarehouseEntryKind, WarehouseInventoryRow } from '@/services/api/warehouseInventory.api'
import { earliestDay } from '../channel-invp/invpFilters'

export const STOCK_OPTIONS: Array<SegmentedOption<StockFilter>> = [
  { value: 'all', label: 'All' },
  { value: 'in-stock', label: 'In Stock' },
  { value: 'out-of-stock', label: 'Out Of Stock' },
]

const day = (date: Date) => format(date, 'yyyy-MM-dd')
export const todayDay = () => day(new Date())
/** Same lookback as Channel INVP: the server rolls stock back at most three months. */
export const earliestAsOf = () => day(earliestDay())

export interface WarehouseInventoryFilters extends Record<string, unknown> {
  search: string
  asOf: string
  stock: StockFilter
  /** Empty means every brand. */
  brands: ProductPlatform[]
}

export const defaultFilters = (): WarehouseInventoryFilters => ({ search: '', asOf: todayDay(), stock: 'all', brands: [] })

/** One figure column of the table; the order here is the order on screen. */
export interface FigureColumn {
  key: string
  label: string
  /** Shown above the column, spanning the columns that share it. */
  group?: string
  value: (row: WarehouseInventoryRow) => number | null
  /** The stock column it reads, so an untracked one can say so. */
  source?: StockColumn
  money?: 'CAD' | 'USD'
  strong?: boolean
  /** A count that opens the SKU's sample history when clicked. */
  opensSamples?: boolean
  /** The history a click on the count opens (the entries that make it up). */
  history?: WarehouseEntryKind
  /** Units of the count that came up short: shown as a note under it, never part of it. */
  short?: (row: WarehouseInventoryRow) => number
}

/** Where the stock sits, so each place has its own colour: our warehouse, the 3PL, the sales platforms. */
export type PlaceTone = 'warehouse' | 'third-party' | 'platform'

export const PLACE_TONE: Record<string, PlaceTone> = { 'Our Warehouse': 'warehouse', '3PL': 'third-party', 'Platform Inventory': 'platform' }

/** Header and cell classes of a place: the same colour runs down the column. */
export const TONE_CLASSES: Record<PlaceTone, { header: string; cell: string }> = {
  warehouse: { header: 'bg-blue-50 text-blue-800', cell: 'bg-blue-50/40' },
  'third-party': { header: 'bg-warning-50 text-warning-800', cell: 'bg-warning-50/40' },
  platform: { header: 'bg-success-50 text-success-800', cell: 'bg-success-50/40' },
}

const HISTORY_OF: Partial<Record<StockColumn, WarehouseEntryKind>> = { own: 'units', returns: 'return', damaged: 'damaged', canada: 'platform-ca', usa: 'platform-us' }

const stock = (source: StockColumn, label: string, group: string, short?: FigureColumn['short']): FigureColumn => ({ key: `${group}:${source}`, label, group, source, value: (row) => row.stock[source], history: HISTORY_OF[source], short })

const OUR_WAREHOUSE = 'Our Warehouse'
const THIRD_PARTY = '3PL'
const PLATFORM_INVENTORY = 'Platform Inventory'

/**
 * The column layout: where the stock sits (our own warehouse, the 3PL, the sales platforms), then the total
 * available and what is on its way. The two totals have no group, so their header spans both header rows.
 */
export const FIGURE_COLUMNS: FigureColumn[] = [
  // Short units were expected on a packaging list but never arrived: a note under Canada, not stock, so not part of any total
  stock('own', 'Canada', OUR_WAREHOUSE, (row) => row.short),
  stock('returns', 'Return', OUR_WAREHOUSE),
  stock('damaged', 'Damaged', OUR_WAREHOUSE),
  stock('thirdParty', 'USA', THIRD_PARTY),
  stock('canada', 'Canada', PLATFORM_INVENTORY),
  stock('usa', 'USA', PLATFORM_INVENTORY),
  { key: 'totalAvailable', label: 'Total available units', value: (row) => row.totalAvailable, strong: true, history: 'total' },
  { key: 'inTransit', label: 'Intransit', value: (row) => row.inTransit, history: 'in-transit' },
  // Information only: not part of the total available, the pipeline or its cost
  { key: 'samples', label: 'Samples', value: (row) => row.samples, opensSamples: true },
  // Total available plus what is on its way (samples are not part of it)
  { key: 'totalPipeline', label: 'Total', value: (row) => row.totalPipeline, strong: true, history: 'pipeline' },
]

export { headerGroups } from '@/utils/headerGroups'
