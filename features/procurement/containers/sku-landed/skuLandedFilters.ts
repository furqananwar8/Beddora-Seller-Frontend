import { format } from 'date-fns'
import type { LandedAmounts, ProductPlatform } from '@/services/api/procurement.api'

export const todayDay = () => format(new Date(), 'yyyy-MM-dd')

export interface SkuLandedFilters extends Record<string, unknown> {
  search: string
  /** YYYY-MM-DD: costs as they stood at the end of that day. */
  asOf: string
  /** Empty means every brand. */
  brands: ProductPlatform[]
  /** SKUs with a landed cost in any of these; empty means every SKU. */
  currencies: Array<keyof LandedAmounts>
}

export const defaultSkuLandedFilters = (): SkuLandedFilters => ({ search: '', asOf: todayDay(), brands: [], currencies: [] })
