import { baseApi } from './baseApi'

// ============================================
// TYPE DEFINITIONS
// ============================================

export type PeriodSummaryPeriod =
  | 'TODAY'
  | 'YESTERDAY'
  | '7DAYSAGO'
  | '14DAYSAGO'
  | '30DAYSAGO'
  | 'MONTH_TO_DATE'
  | 'THIS_MONTH_FORECAST'
  | 'LAST_MONTH'
  | 'THIS_WEEK'
  | 'LAST_WEEK'
  | '2WEEKSAGO'
  | '3WEEKSAGO'
  | '2MONTHSAGO'
  | '3MONTHSAGO'
  | '2DAYSAGO'
  | '3DAYSAGO'
  | '7DAYS'
  | '14DAYS'
  | '30DAYS'
  | '8DAYSAGO'

export interface PeriodSummary {
  period: PeriodSummaryPeriod
  salesRevenue: number
  salesCount: number
  ordersUnitCount: number
  totalFees: number
  totalRefunds: number
  totalRefundsCount: number
  totalCOGS: number
  totalExpenses: number
  netProfit: number
  netMargin: number
}

export interface ProfitSummary {
  summary: {
    currency?: string

    totalRevenue: number
    totalExpense: number
    totalProfit: number
    totalOrders: number
    totalUnits: number
    totalRefunds: number
    totalRefundsCount?: number
    totalFees: number
    totalCOGS: number
    totalExpenses: number

    refundCost?: number
    refundDetails?: {
      refundedAmount: number
      refundCommission: number
      promotion: number
      valueOfReturnedItems: number
      refundedReferralFee: number
    }

    advertisingCost?: number
    /** Sales Amazon attributes to the ads (14-day); ACOS = advertisingCost / this. */
    advertisingSales?: number
    advertisingDetails?: {
      sponsoredProducts: number
      sponsoredBrandsVideo: number
      sponsoredDisplay: number
      sponsoredBrands: number
    }

    totalPromo?: number

    amazonFeeDetails?: {
      fbaStorageFee: number
      fbaPerUnitFulfillmentFee: number
      referralFee: number
      dealParticipationFee: number
      dealPerformanceFee: number
      fbaDisposalFee: number
      salesTaxCollectionFee: number
      reversalReimbursement: number
      other: number
      /** Tax charged on each fee; the fee amounts above are Base only. */
      feeTax?: Record<string, number>
    }
  }

  totalExpenses: number
  totalCOGS: number
  totalFees: number
  salesRevenue: number
  netMargin: number
  netProfit: number
  periods: PeriodSummary[]
}

export interface ProductProfitBreakdown {
  sku: string

  productId: string | null
  productTitle: string | null
  asin: string | null
  imageUrl: string | null
  grossMargin: number
  // Sales
  unitsSold: number
  salesRevenue: number

  // Refunds
  totalRefunds: number
  refundAmount: number
  refundCost: number
  refundDetails: any

  // Promo
  promoRebates: number

  // Ads
  advertisingCost: number
  /** Sales Amazon attributes to the ads (14-day), per SKU; ACOS = ads / this. */
  advertisingSales?: number

  // Amazon fees
  totalFees: number
  /** Storage Amazon has billed (settled) in the period; it is already inside totalFees. */
  fbaStorageFee?: number
  /** Long-term storage surcharge: shown beside the profit, not part of totalFees. */
  longTermStorageFee?: number
  /** Storage estimate of months not billed yet: shown beside the profit, not part of totalFees. */
  estimatedStorageFee?: number
  /** Best Sellers Rank from Amazon's Catalog API: main category (and its name), then the most specific sub-category. Null when unranked. */
  salesRank?: number | null
  salesRankCategory?: string | null
  salesSubRank?: number | null
  salesSubRankCategory?: string | null
  fbaFees: number
  fbaFulfillmentFee: number
  salesTaxServiceFees: number
  reversalReimbursements: number
  sellingFees: number
  otherAmazonAdjustments: number

  // COGS
  cogsRate: number
  totalCOGS: number

  // Profit
  totalExpenses: number
  grossProfit: number
  netProfit: number

  // Performance
  realACOS: number
  roi: number
  margin: number
  netMargin: number

  avgProfitPerUnit: number

  marketplace?: string
  /** Set on a group row other than a parent (brand, supplier, ...): the group's name. */
  groupLabel?: string
  /** `parent` / `child` / `standalone`, or the grouping of a group row (`brand`, `supplier`, ...). */
  groupType?: string
  children?: ProductProfitBreakdown[]
}

/** What the products table groups SKU rows by (`none` lists every SKU on its own). */
export type ProductGrouping = 'none' | 'asin' | 'parent' | 'marketplace' | 'brand' | 'supplier' | 'channel' | 'coupon'

/** A product's refunded units for one return reason and status. */
export interface RefundReasonSlice {
  reasonCode: string | null
  label: string
  status: string | null
  units: number
  comments: string[]
}

/** One customer's return message, with when the item came back. */
export interface RefundMessage {
  comment: string
  /** ISO; null when Amazon gave no return date. */
  returnedAt: string | null
  reason: string
  status: string | null
  orderId: string | null
  sku: string | null
}

export interface RefundReasonBreakdown {
  totalUnits: number
  reasons: RefundReasonSlice[]
  /** Every customer comment on these refunds' returns, newest first. */
  messages: RefundMessage[]
}

export interface RefundReasonFilters {
  skus: string[]
  startDate: string
  endDate: string
  marketplaces?: string[]
}

export interface MarketplaceProfitBreakdown {
  marketplaceId: string
  marketplaceName: string
  marketplaceCode: string
  salesRevenue: number
  totalExpenses: number
  totalFees: number
  totalRefunds: number
  totalCOGS: number
  grossProfit: number
  netProfit: number
  grossMargin: number
  netMargin: number
  orderCount: number
}

export interface OrderItemProfitBreakdown {
  id: string
  orderId: string
  orderNumber: string
  orderDate: string
  orderStatus: string
  shipDate?: string | null
  marketplace: string
  marketplaceCode: string
  productId: string
  sku: string
  productTitle: string | null
  productImageUrl: string | null
  unitPrice: number
  quantity: number
  salesRevenue: number
  refundCount: number
  sellableReturnsPercent: number
  amazonFees: number
  cogs: number
  grossProfit: number
  expenses: number
  netProfit: number
  coupon?: string | null
  comment?: string | null
  currency: string
}

export interface ProfitTrendData {
  date: string
  period: string
  salesRevenue: number
  totalExpenses: number
  totalFees: number
  totalRefunds: number
  totalCOGS: number
  grossProfit: number
  netProfit: number
  grossMargin: number
  netMargin: number
  orderCount: number
}

export interface ProfitTrendsResponse {
  data: ProfitTrendData[]
  period: 'day' | 'week' | 'month'
  startDate: string
  endDate: string
}

export interface ProfitSummaryResponse {
  success: boolean
  data: ProfitSummary
}

export interface ChannelSettlementProduct {
  sku: string
  title: string
  imageUrl: string | null
  itemId: string
  orders: number
  units: number
  refunds: number
  sales: number
  promo: number
  ads: number
  refundAmount: number
  fees: number
  cogs: number | null
  netProfit: number
  accountLevel?: boolean
}

export interface ProductBreakdownResponse {
  success: boolean
  data: ProductProfitBreakdown[]
  totalRecords: number
}

export interface MarketplaceBreakdownResponse {
  success: boolean
  data: MarketplaceProfitBreakdown[]
  totalRecords: number
}

export interface ProfitTrendsApiResponse {
  success: boolean
  data: ProfitTrendsResponse
}

export interface OrderItemsBreakdownResponse {
  success: boolean
  data: OrderItemProfitBreakdown[]
  totalRecords: number
}

export interface PLPeriodValue {
  period: string
  value: number
}

export interface PLMetricRow {
  parameter: string
  isExpandable: boolean
  periods: PLPeriodValue[]
  total: number
  children?: PLMetricRow[]
}

export interface PLResponse {
  periods: string[]
  currentPeriod: string
  metrics: PLMetricRow[]
  startDate: string
  endDate: string
}

export interface PLResponseApi {
  success: boolean
  data: PLResponse
}

export interface ProfitTrendsSimpleResponse {
  labels: string[]
  profit: number[]
  revenue: number[]
}

export interface ProductTrendDateValue {
  date: string
  value: number
  changePercent: number
}

export interface ProductTrendsResponse {
  products: Array<{
    productId: string
    sku: string
    productTitle: string | null
    productImageUrl: string | null
    dailyValues: ProductTrendDateValue[]
    chartData: number[]
  }>
  dates: string[]
  metric: string
}

interface ProfitSummaryMultiplePeriodsArgs {
  accountId?: string
  amazonAccountId?: string
  marketplaceId?: string
}

export interface CountryProfitBreakdown {
  country: string
  region: string

  profit: number
  orders: number
  stock: number
  unitsSold: number
  sales: number

  totalFees: number
  totalPromo: number
  totalCOGS: number
  totalExpenses: number

  // Backward-compatible fields
  amazonFees?: number
  promoRebates?: number
  costOfGoods?: number
  indirectExpenses?: number

  grossProfit: number
  estimatedPayout: number
  netProfit: number

  margin: number
  roi: number
  realACOS: number

  sellingFees: number
  fbaFees: number
  otherAmazonAdj: number

  cogsBuyingPrice: number
  cogsShippingPrice: number
  cogsImportPrice: number

  advertisingCost: number

  advertisingDetails: {
    sponsoredProducts: number
    sponsoredBrandsVideo: number
    sponsoredDisplay: number
    sponsoredBrands: number
  }

  totalRefunds: number
  totalRefundsCount: number
  refundedUnits: number
  refundPercentage: number
  refundCost: number

  refundDetails: {
    refundedAmount: number
    refundCommission: number
    promotion: number
    valueOfReturnedItems: number
    refundedReferralFee: number
  }

  amazonFeeDetails: {
    fbaStorageFee: number
    fbaPerUnitFulfillmentFee: number
    referralFee: number
    dealParticipationFee: number
    dealPerformanceFee: number
    fbaDisposalFee: number
    salesTaxCollectionFee: number
    reversalReimbursement: number
    other: number
    /** Tax charged on each fee; the fee amounts above are Base only. */
    feeTax?: Record<string, number>
  }

  sellableReturns: number
  totalReturns: number
  sellableReturnsPercent: number
}

export interface Marketplace {
  id: string
  name: string
  code: string
  country: string
  isDefault?: boolean
}

export interface MarketplacesResponse {
  success: boolean
  data: Marketplace[]
}

// ============================================
// PROFIT FILTERS
// ============================================

export interface ProfitFilters {
  accountId?: string
  amazonAccountId?: string
  marketplaceId?: string
  marketplace?: string
  marketplaces?: string[]
  sku?: string
  search?: string
  startDate?: string
  endDate?: string
  period?: 'day' | 'week' | 'month'
  preset?: 'last-12-months' | 'last-3-months' | 'last-30-days' | 'custom'
  periodicity?: 'day' | 'week' | 'month'
  currency?: string
  interval?: 'daily' | 'weekly' | 'monthly'
  metric?: string
  page?: number
  limit?: number
  /** Products table only. */
  groupBy?: ProductGrouping
  splitByMarketplace?: boolean
}

export interface CompareSalesSnapshot {
  totalOrderItems: number
  unitsOrdered: number
  orderedProductSales: number
  adSpend: number
  avgUnitsPerOrderItem: number
  avgSalesPerOrderItem: number
}

export interface CompareSalesPeriod {
  key: string
  label: string
  subtitle: string
  color: string
  /** Business dates of the period, yyyy-MM-dd. */
  startDate: string
  endDate: string
  units: number
  sales: number
  avgUnits: number
  avgSales: number
  orderItems: number
  adSpend: number
}

export interface CompareSalesHourly {
  hour: string
  today: number
  yesterday: number
  lastWeek: number
  lastYear: number
}

export interface CompareSalesResponse {
  /** Currency every amount is reported in. */
  currency: string
  snapshot: CompareSalesSnapshot
  comparisons: CompareSalesPeriod[]
  hourly: {
    units: CompareSalesHourly[]
    sales: CompareSalesHourly[]
    orderItems: CompareSalesHourly[]
  }
}

// ============================================
// RTK QUERY ENDPOINTS
// ============================================

export const profitApi = baseApi.injectEndpoints({
  overrideExisting: true,

  endpoints: (builder) => ({
    // ============================================================
    // Settlement Report Summary
    // ============================================================

    getSettlementReportSummary: builder.query<
      ProfitSummary,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/settlement-report/summary',
        params: {
          period: filters.period,
          preset: filters.preset,
          reportType: 'settlement-type',

          // IMPORTANT:
          // Custom date range is sent directly to backend.
          startDate: filters.startDate,
          endDate: filters.endDate,

          accountId: filters.accountId,
          amazonAccountId: filters.amazonAccountId,

          marketplaceId: filters.marketplaceId,
          marketplace: filters.marketplace,
          marketplaces: filters.marketplaces,

          sku: filters.sku,
          currency: filters.currency,
        },
      }),

      transformResponse: (
        response: any
      ): ProfitSummary => {
        return response as ProfitSummary
      },

      providesTags: ['Profit'],
      keepUnusedDataFor: 120,
    }),

    // ============================================================
    // PROFIT SUMMARY
    // ============================================================

    getProfitSummary: builder.query<
      ProfitSummary,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/summary',
        params: {
          period: filters.period,
          preset: filters.preset,

          // IMPORTANT:
          // Custom date range is sent directly to backend.
          startDate: filters.startDate,
          endDate: filters.endDate,

          accountId: filters.accountId,
          amazonAccountId: filters.amazonAccountId,

          marketplaceId: filters.marketplaceId,
          marketplace: filters.marketplace,
          marketplaces: filters.marketplaces,

          sku: filters.sku,
          currency: filters.currency,
        },
      }),

      transformResponse: (
        response: any
      ): ProfitSummary => {
        return response as ProfitSummary
      },

      providesTags: ['Profit'],
      keepUnusedDataFor: 120,
    }),

    // ============================================================
    // PROFIT BY PRODUCT
    // ============================================================

    getProfitByProduct: builder.query<
      ProductProfitBreakdown[],
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/by-product',
        params: filters,
      }),

      transformResponse: (
        response: ProductBreakdownResponse
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 180,
    }),

    // ============================================================
    // REFUND REASONS (one product's refunds by return reason)
    // ============================================================

    getRefundReasons: builder.query<RefundReasonBreakdown, RefundReasonFilters>({
      query: ({ skus, ...filters }) => ({
        url: '/profit/refund-reasons',
        params: { ...filters, skus: skus.join(',') },
      }),
      transformResponse: (response: { data: RefundReasonBreakdown }) => response.data,
      providesTags: ['Profit'],
      keepUnusedDataFor: 180,
    }),

     // ============================================================
    // Settlement Products
    // ============================================================

    getSettlementReportProducts: builder.query<
      ProductProfitBreakdown[],
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/settlement-report/products',
        params: filters,
      }),

      transformResponse: (
        response: ProductBreakdownResponse
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 180,
    }),

    // Settlement report of a non-Amazon channel (Walmart US): its products, from the channel's own settled data
    getChannelSettlementProducts: builder.query<
      ChannelSettlementProduct[],
      { channel: string; currency?: string; dayBasis?: 'utc' | 'local'; startDate: string; endDate: string }
    >({
      query: ({ channel, ...params }) => ({
        url: `/profit/settlement-report/channel/${channel}/products`,
        params,
      }),
      transformResponse: (response: { data: ChannelSettlementProduct[] }) => response.data,
      providesTags: ['Profit'],
      keepUnusedDataFor: 180,
    }),

    // ============================================================
    // PROFIT BY MARKETPLACE
    // ============================================================

    getProfitByMarketplace: builder.query<
      MarketplaceProfitBreakdown[],
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/by-marketplace',
        params: filters,
      }),

      transformResponse: (
        response: MarketplaceBreakdownResponse
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 180,
    }),

    // ============================================================
    // PROFIT TRENDS
    // ============================================================

    getProfitTrends: builder.query<
      ProfitTrendsResponse,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/trends',
        params: filters,
      }),

      transformResponse: (
        response: ProfitTrendsApiResponse
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 300,
    }),

    // ============================================================
    // PROFIT BY ORDER ITEMS
    // ============================================================

    getProfitByOrderItems: builder.query<
      OrderItemProfitBreakdown[],
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/by-order-items',
        params: filters,
      }),

      transformResponse: (
        response: OrderItemsBreakdownResponse
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 120,
    }),

    // ============================================================
    // P&L
    // ============================================================

    getPLByPeriods: builder.query<
      PLResponse,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/pl',
        params: filters,
      }),

      transformResponse: (
        response: PLResponseApi
      ) => response.data,

      providesTags: ['Profit'],
      keepUnusedDataFor: 300,
    }),

    // ============================================================
    // PROFIT BY COUNTRY
    // ============================================================

  getProfitByCountry: builder.query<
      CountryProfitBreakdown[],
      ProfitFilters
    >({
      query: (filters) => {
        let formattedMarketplaces: string | undefined = undefined

        if (Array.isArray(filters.marketplaces)) {
          formattedMarketplaces = filters.marketplaces.filter(Boolean).join(',')
        } else if (typeof filters.marketplaces === 'string') {
          formattedMarketplaces = filters.marketplaces
        } else if (filters.marketplace) {
          formattedMarketplaces = filters.marketplace
        }

        return {
          url: '/profit/map',
          params: {
            startDate: filters.startDate,
            endDate: filters.endDate,
            accountId: filters.accountId,
            amazonAccountId: filters.amazonAccountId,
            marketplaceId: filters.marketplaceId,
            marketplaces: formattedMarketplaces,
            currency: filters.currency,
          },
        }
      },

      transformResponse: (
        response: {
          success?: boolean
          data?: CountryProfitBreakdown[]
        }
      ) => response.data ?? [],

      providesTags: ['Profit'],
      keepUnusedDataFor: 300,
    }),

    // ============================================================
    // SIMPLE PROFIT TRENDS
    // ============================================================

    getProfitTrendsSimple: builder.query<
      ProfitTrendsSimpleResponse,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/trends/simple',
        params: {
          startDate: filters.startDate,
          endDate: filters.endDate,

          interval:
            filters.interval || 'daily',

          accountId: filters.accountId,
          amazonAccountId:
            filters.amazonAccountId,

          marketplaceId:
            filters.marketplaceId,

          marketplaces:
            filters.marketplaces,

          currency:
            filters.currency,
        },
      }),

      providesTags: ['Profit'],
      keepUnusedDataFor: 300,
    }),

    // ============================================================
    // PRODUCT TRENDS
    // ============================================================

    getProductTrends: builder.query<
      ProductTrendsResponse,
      ProfitFilters
    >({
      query: (filters) => ({
        url: '/profit/trends/products',
        params: {
          startDate: filters.startDate,
          endDate: filters.endDate,

          metric:
            filters.metric || 'sales',

          periodicity:
            filters.periodicity || 'day',

          accountId:
            filters.accountId,

          amazonAccountId:
            filters.amazonAccountId,

          marketplaceId:
            filters.marketplaceId,

          marketplaces:
            filters.marketplaces,

          currency:
            filters.currency,

          page:
            filters.page,

          limit:
            filters.limit,
        },
      }),

      providesTags: ['Profit'],
      keepUnusedDataFor: 300,
    }),

    // ============================================================
    // MARKETPLACES
    // ============================================================

    getMarketplaces: builder.query<
      Marketplace[],
      { accountId?: string }
    >({
      query: ({ accountId }) => ({
        url: '/marketplaces',
        params: {
          accountId,
        },
      }),

      transformResponse: (
        response: MarketplacesResponse
      ) => response.data,

      providesTags: ['Marketplaces'],
      keepUnusedDataFor: 3600,
    }),

    // ============================================================
    // MULTIPLE PERIOD PRODUCT TRENDS
    // ============================================================

    getProfitSummaryMultiplePeriods:
      builder.query<any, ProfitSummaryMultiplePeriodsArgs>({
        query: () => ({
          url: '/profit/trends/products-multiple-period',
        }),

        providesTags: ['Profit'],
        keepUnusedDataFor: 300,
      }),

    getCompareSales: builder.query<CompareSalesResponse, ProfitFilters>({
      query: (filters) => ({
        url: '/profit/business-report/sales',
        params: {
          startDate: filters.startDate,
          endDate: filters.endDate,
          accountId: filters.accountId,
          amazonAccountId: filters.amazonAccountId,
          marketplaceId: filters.marketplaceId,
          marketplace: filters.marketplace,
          marketplaces: filters.marketplaces,
          sku: filters.sku,
          currency: filters.currency,
        },
      }),
      transformResponse: (response: any) => response.data,
      providesTags: ['Profit'],
      keepUnusedDataFor: 120,
    }),
  }),
})

// ============================================
// HOOKS
// ============================================

export const {
  useGetSettlementReportSummaryQuery,
  useGetSettlementReportProductsQuery,
  useGetChannelSettlementProductsQuery,
  useGetProfitSummaryQuery,
  useGetCompareSalesQuery,
  useGetProfitByProductQuery,
  useGetRefundReasonsQuery,
  useGetProfitByMarketplaceQuery,
  useGetProfitTrendsQuery,
  useGetProfitByOrderItemsQuery,
  useGetPLByPeriodsQuery,
  useGetProfitByCountryQuery,
  useGetProfitTrendsSimpleQuery,
  useGetProductTrendsQuery,
  useGetMarketplacesQuery,
  useLazyGetSettlementReportSummaryQuery,
  useLazyGetProfitSummaryQuery,
  useLazyGetProfitByProductQuery,
  useLazyGetProfitByMarketplaceQuery,
  useLazyGetCompareSalesQuery,
  useLazyGetProfitTrendsQuery,
  useLazyGetProfitByOrderItemsQuery,
  useLazyGetPLByPeriodsQuery,
  useLazyGetProfitByCountryQuery,
  useLazyGetProfitTrendsSimpleQuery,
  useLazyGetProductTrendsQuery,
  useLazyGetMarketplacesQuery,
  useGetProfitSummaryMultiplePeriodsQuery,
} = profitApi