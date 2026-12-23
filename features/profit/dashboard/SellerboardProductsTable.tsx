'use client'

import { useAiContext } from '@/components/ai-assistant'

import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/design-system/tables'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { ProductProfitBreakdown } from '@/services/api/profit.api'
import { getFeeTaxRows, sumFeeTaxRows } from '@/utils/feeTax'
import { StatModal, StatModalData } from '@/components/stats/stats.modal'
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
} from '@/utils/format'
import { ProductIdentityCell } from './ProductIdentityCell'
import { RefundReasonsPopover, type RefundReasonsScope } from './components/RefundReasonsPopover'
import { FbaStockPopover } from './components/FbaStockPopover'
import { useGetFbaStockQuery, type FbaStockSummary } from '@/services/api/inventoryPlanner.api'
import { cn } from '@/utils/cn'
import { useColumnResize } from '@/hooks/useColumnResize'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useFitToViewport } from '@/hooks/useFitToViewport'
import { ColumnResizeHandle, columnWidthStyle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { lossTone, profitTone } from '@/utils/profitTone'

/* ──────────────────────────────────────────────────────
 * Types
 * ────────────────────────────────────────────────────── */

/** Starting widths of the two columns `frozenColumnsKey` freezes: the product, then the figure beside it. */
const FROZEN_WIDTHS = [380, 110] as const

/** State handed to a column's cell renderer. */
export interface ProductTableCellContext {
  isChild: boolean
  isExpanded: boolean
  hasChildren: boolean
  toggle: () => void
}

/**
 * Column definition for the optional `columns` mode. Rows may carry `children` (grouped, expandable rows).
 * Without `columns` the table renders its built-in Amazon columns exactly as before.
 */
export interface ProductTableColumn<Row = any> {
  id: string
  header: React.ReactNode
  align?: 'left' | 'right' | 'center'
  minWidth?: number
  /** Makes the column sortable. Child rows keep their order. */
  sortValue?: (row: Row) => number | string
  render: (row: Row, ctx: ProductTableCellContext) => React.ReactNode
}

export interface SellerboardProductsTableProps {
  products?: ProductProfitBreakdown[]
  isLoading?: boolean
  isFetching?: boolean
  searchTerm?: string
  onSearchChange?: (term: string) => void
  error?: any
  /** Custom columns. Rows are then arbitrary objects (not ProductProfitBreakdown). */
  columns?: ProductTableColumn[]
  /** `columns` mode: freezes the first two columns behind one drag handle; their width is remembered under this key. */
  frozenColumnsKey?: string
  /** Unique key of a row. Defaults to `row.sku`. */
  getRowKey?: (row: any) => string
  /** Extra classes for a row in `columns` mode, e.g. a background tint by status. */
  getRowClassName?: (row: any) => string | undefined
  /** Sort column used on first render. Defaults to `netProfit`. */
  defaultSortColumn?: string
  /** Rows per page. Defaults to 20. */
  pageSize?: number
  /** Tells the screen which rows the table shows and in what order (top-level rows, after sorting) and which page is open, so an export can follow it. */
  onViewChange?: (view: { keys: string[]; page: number }) => void
  /** Replaces the "Showing x to y" text and keeps the footer visible with a single page. */
  footerContent?: React.ReactNode | ((range: { from: number; to: number; total: number }) => React.ReactNode)
  /** Message when no rows match. */
  emptyMessage?: string
  /** Size the table's box to the window, leaving this many pixels under it (its footer and the page padding), instead of the fixed 500px box. */
  fitWindowReserve?: number
  /** What the rows cover; when set, a refund count opens that product's refunds by reason. */
  refundReasonsScope?: RefundReasonsScope
  /** When set, each product shows "FBA stock: N" opening its stock details; `marketplace` (CA, US...) narrows it to one marketplace. */
  fbaStockScope?: { marketplace?: string }
  /** The report's currency; the product cell's price and COGS show its symbol (C$...). */
  currency?: string
  /** Who manages a SKU (Profit > PM Incentive). When given, a Manager column shows next to the product. */
  managersOfSku?: (sku: string) => string[]
}

type SortColumn = string

type BuiltInSortColumn =
  | 'name'
  | 'units'
  | 'refunds'
  | 'refundPct'
  | 'manager'
  | 'sales'
  | 'promo'
  | 'ads'
  | 'refundCost'
  | 'amazonFees'
  | 'cogs'
  | 'grossProfit'
  | 'netProfit'
  | 'margin'
  | 'roi'
  | 'bsr'
  | 'storageFee'
  | 'netAfterStorage'
  | 'adSales'
  | 'tacos'
  | 'acos'

type SortDirection = 'asc' | 'desc'

type ProductWithChildren = ProductProfitBreakdown & {
  children?: ProductProfitBreakdown[]
  marketplace?: string
}

/** Estimated storage (monthly + long-term): shown, never deducted from gross or net profit. */
const storageFeeOf = (product: ProductProfitBreakdown) => Number(product.estimatedStorageFee || 0) + Number(product.longTermStorageFee || 0)

/** Net profit once the estimated storage cost is taken out (display only). */
const netAfterStorageOf = (product: ProductProfitBreakdown) => (product.netProfit || 0) - storageFeeOf(product)

/** Refunded units as a percentage of units sold (the same rate the period tiles use). */
const refundRateOf = (product: ProductProfitBreakdown) => (product.unitsSold ? ((product.totalRefunds || 0) / product.unitsSold) * 100 : 0)

/** Ads as a percentage of sales. */
const tacosOf = (product: ProductProfitBreakdown) => (product.salesRevenue ? (Math.abs(product.advertisingCost || 0) / product.salesRevenue) * 100 : 0)

/** Ad spend as a percentage of the sales Amazon attributes to those ads; null while there are no ad sales to divide by. */
const acosOf = (product: ProductProfitBreakdown) => (product.advertisingSales ? (Math.abs(product.advertisingCost || 0) / product.advertisingSales) * 100 : null)

/* ──────────────────────────────────────────────────────
 * Tooltip Information Map
 * ────────────────────────────────────────────────────── */

const COLUMN_TOOLTIPS: Record<
  BuiltInSortColumn | 'info',
  { title: string; formula: string; note?: string }
> = {
  name: {
    title: 'Product Information',
    formula: 'SKU / ASIN + Product Title',
    note: 'Displays selling price per unit, unit COGS, and unit promotion.',
  },
  units: {
    title: 'Units Sold',
    formula: 'Sum(Quantity Shipped across Shipment Events)',
    note: 'Derived directly from items.contexts[].quantityShipped.',
  },
  refunds: {
    title: 'Refund Units Count',
    formula: 'Sum(Quantity Refunded across Refund Events)',
    note: 'Total units returned or adjusted during the selected period.',
  },
  refundPct: {
    title: 'Refund %',
    formula: '(Refund Units / Units Sold) × 100',
    note: 'Share of the units sold in the period that were refunded.',
  },
  manager: {
    title: 'Product Manager',
    formula: 'Managers assigned on Profit > PM Incentive',
    note: 'A parent or group row lists the managers of the SKUs under it.',
  },
  sales: {
    title: 'Sales Revenue',
    formula: 'Sum(Product Principal Charges for Shipments)',
    note: 'Gross revenue excluding sales tax and promotional discounts.',
  },
  promo: {
    title: 'Promotional Rebates',
    formula: 'Sum(Order Discounts & Promotion Credits)',
    note: 'Discounts given to buyers on sales orders.',
  },
  ads: {
    title: 'Advertising Cost',
    formula: 'SP + SB + SB Video + SD Ad Spend',
    note: 'Matched by SKU or ASIN from Amazon Advertising reports.',
  },
  refundCost: {
    title: 'Net Refund Cost',
    formula: '(Refunded Amount + Tax) + Promo - Refunded Referral Fee + Refund Commission',
    note: 'The total net cash outflow resulting from customer returns.',
  },
  amazonFees: {
    title: 'Amazon Fees',
    formula: 'Referral Fee + FBA Fulfillment + Storage Fees + Refund Commissions + Fee Taxes',
    note: 'Total seller fees deducted by Amazon for services and fulfillment.',
  },
  cogs: {
    title: 'Cost of Goods Sold (COGS)',
    formula: 'Units Sold × Unit COGS Rate',
    note: 'Sourced from your configured product unit cost database.',
  },
  grossProfit: {
    title: 'Gross Profit',
    formula: 'Sales Revenue - Promo - Ads - Amazon Fees - COGS - Refund Cost',
    note: 'Profit directly generated from product operations before indirect expenses.',
  },
  netProfit: {
    title: 'Net Profit (before storage)',
    formula: 'Gross Profit - Indirect Expenses',
    note: 'Final profit remaining after deducting all direct and indirect expenses.',
  },
  margin: {
    title: 'Profit Margin',
    formula: '(Net Profit / Sales Revenue) × 100',
    note: 'Percentage of sales revenue converted into net profit.',
  },
  roi: {
    title: 'Return on Investment (ROI)',
    formula: '(Net Profit / Total COGS) × 100',
    note: 'Efficiency percentage of capital invested in inventory.',
  },
  bsr: {
    title: 'Best Sellers Rank',
    formula: 'Amazon Category Sales Rank',
    note: 'Current or historical rank position in primary category.',
  },
  storageFee: {
    title: 'Storage Fee (estimated)',
    formula: 'Estimated monthly storage + long-term storage',
    note: 'Shown for reference only: not deducted from gross or net profit.',
  },
  netAfterStorage: {
    title: 'Net Profit After Storage',
    formula: 'Net Profit - Storage Fee (estimated)',
    note: 'What is left once the estimated storage cost is taken out.',
  },
  tacos: {
    title: 'Total Advertising Cost of Sales (TACOS)',
    formula: '(Ads / Sales Revenue) × 100',
    note: 'Share of sales spent on advertising.',
  },
  adSales: {
    title: 'Ads Spend Sales',
    formula: 'Sales Amazon attributes to the ads (14-day)',
    note: 'Sales that came through advertising: the figure ACOS divides the ad spend by.',
  },
  acos: {
    title: 'Advertising Cost of Sales (ACOS)',
    formula: '(Ads / Ad Sales) × 100',
    note: 'Ad spend against only the sales Amazon attributes to the ads (14-day). Empty when the product had no ad sales.',
  },
  info: {
    title: 'Detailed Financial Audit',
    formula: 'Full Breakdown Modal',
    note: 'Opens itemized fee, refund, COGS, and sales statement breakdown.',
  },
}

/* ──────────────────────────────────────────────────────
 * Tooltip UI Component
 * ────────────────────────────────────────────────────── */

/** The last columns: their tooltip opens leftwards so it never reaches past the table's right edge. */
const END_ALIGNED_TOOLTIPS = new Set<BuiltInSortColumn | 'info'>(['bsr', 'info'])

/**
 * A column's explanation on header hover. Not rendered (display: none) until then, so a hidden tooltip never widens
 * the table's scroll area and the table fills exactly the width it has.
 */
const HeaderTooltip: React.FC<{ columnKey: BuiltInSortColumn | 'info' }> = ({
  columnKey,
}) => {
  const info = COLUMN_TOOLTIPS[columnKey]
  if (!info) return null
  const atEnd = END_ALIGNED_TOOLTIPS.has(columnKey)

  return (
    <div className={cn('absolute top-full mt-2 hidden w-64 p-3 bg-gray-900 text-white text-left text-xs rounded-md shadow-xl group-hover:block pointer-events-none z-50 font-normal normal-case whitespace-normal', atEnd ? 'right-0' : 'left-1/2 -translate-x-1/2')}>
      <div className="font-semibold text-white mb-1 border-b border-gray-700 pb-1 flex items-center gap-1.5">
        <span>{info.title}</span>
      </div>
      <div className="text-gray-300 font-mono text-[11px] bg-gray-800 p-1.5 rounded mb-1.5 border border-gray-700/50 break-words">
        {info.formula}
      </div>
      {info.note && <div className="text-gray-400 text-[10px] leading-tight">{info.note}</div>}
      <div className={cn('absolute bottom-full border-4 border-transparent border-b-gray-900', atEnd ? 'right-4' : 'left-1/2 -translate-x-1/2')} />
    </div>
  )
}

/** The managers of a row: each name on its own line, "—" when nobody manages the SKU. */
const ManagerCell: React.FC<{ names: string[] }> = ({ names }) =>
  names.length === 0 ? (
    <span className="text-text-muted">—</span>
  ) : (
    <div className="flex flex-col text-sm leading-tight" title={names.join(', ')}>
      {names.slice(0, 2).map((name) => (
        <span key={name} className="max-w-[160px] truncate">{name}</span>
      ))}
      {names.length > 2 && <span className="text-xs text-text-muted">+{names.length - 2} more</span>}
    </div>
  )

/* ──────────────────────────────────────────────────────
 * Build StatModal Data
 * ────────────────────────────────────────────────────── */

const buildProductStatData = (
  p: ProductProfitBreakdown
): StatModalData => {
  const refundCount = p.totalRefunds || 0
  const refundCost = Math.abs(p.refundCost || 0)
  const totalFees = Math.abs(p.totalFees || 0)
  const advertisingCost = Math.abs(p.advertisingCost || 0)
  const totalCOGS = Math.abs(p.totalCOGS || 0)
  const promoRebates = Math.abs(p.promoRebates || 0)

  const refundDetails = (p as any).refundDetails || {}
  const feeDetails = (p as any).amazonFeeDetails || {}

  const refundTax = Number(refundDetails.refundTax ?? (p as any).refundTax ?? 0)
  const feeTaxRows = getFeeTaxRows(feeDetails.feeTax)

  return {
    title: p.productTitle || p.sku || 'Product',
    unitCount: p.unitsSold,

    sections: [
      {
        title: 'Sales',
        value: p.salesRevenue,
        currency: true,
        defaultOpen: true,
      },
      {
        title: 'Units',
        value: p.unitsSold,
        defaultOpen: true,
      },
      {
        title: 'Advertising cost',
        value: advertisingCost,
        currency: true,
        children: [
          {
            label: 'Advertising cost',
            value: advertisingCost,
            currency: true,
          },
        ].filter((item) => Math.abs(Number(item.value || 0)) > 0),
      },
      {
        title: 'Refund cost',
        value: refundCost,
        currency: true,
        defaultOpen: true,
        children: [
          {
            label: 'Refunded amount',
            value: -(refundDetails.refundedAmount || 0),
            currency: true,
          },
          {
            label: 'Value of returned items',
            value: refundDetails.valueOfReturnedItems || 0,
            currency: true,
          },
          {
            label: 'Sales tax refunded',
            value: refundTax,
            currency: true,
            tooltipKey: 'Sales tax refunded',
          },
          {
            label: 'Promotion adjustment',
            value: refundDetails.promotion || 0,
            currency: true,
          },
          {
            label: 'Refund commission',
            value: -(refundDetails.refundCommission || 0),
            currency: true,
          },
          {
            label: 'Refunded referral fee',
            value: refundDetails.refundedReferralFee || 0,
            currency: true,
          },
          {
            label: 'Refund count',
            value: refundCount,
            integer: true,
          },
        ].filter(
          (item) => item.integer || Math.abs(Number(item.value || 0)) > 0
        ),
      },
      {
        title: 'Amazon fees',
        value: totalFees,
        currency: true,
        defaultOpen: true,
        children: [
          {
            label: 'FBA per unit fulfillment fee',
            value: feeDetails.fbaPerUnitFulfillmentFee ?? p.fbaFees,
            currency: true,
          },
          {
            label: 'Selling fees / Referral fee',
            value: feeDetails.referralFee ?? p.sellingFees,
            currency: true,
          },
          {
            label: 'FBA storage fee',
            value: feeDetails.fbaStorageFee,
            currency: true,
          },
          {
            label: 'Other transaction fee',
            value: feeDetails.salesTaxCollectionFee,
            currency: true,
          },
          {
            label: 'Reversal reimbursement',
            value: feeDetails.reversalReimbursement,
            currency: true,
          },
          {
            label: 'Other Amazon adjustments',
            value: feeDetails.other,
            currency: true,
          },
        ].filter((item) => Math.abs(Number(item.value || 0)) > 0),
      },
      ...(feeTaxRows.length > 0
        ? [
            {
              title: 'Tax',
              value: sumFeeTaxRows(feeTaxRows),
              currency: true,
              defaultOpen: true,
              children: feeTaxRows.map((row) => ({
                label: row.label,
                value: row.value,
                currency: true,
              })),
            },
          ]
        : []),
      {
        title: 'Cost of goods',
        value: totalCOGS,
        currency: true,
        defaultOpen: true,
        children: [
          {
            label: 'Cost of goods sold',
            value: totalCOGS,
            currency: true,
          },
        ].filter((item) => Math.abs(Number(item.value || 0)) > 0),
      },
    ],

    summaryRows: [
      {
        label: 'Promo',
        value: promoRebates,
        currency: true,
      },
      {
        label: 'Gross profit',
        value: p.grossProfit,
        currency: true,
      },
      {
        label: 'Net profit',
        value: p.netProfit,
        currency: true,
      },
      // Shown for awareness, not deducted from Net profit
      ...[
        { label: 'Est. storage cost', value: Number(p.estimatedStorageFee || 0), currency: true },
        { label: 'Long-term storage', value: Number(p.longTermStorageFee || 0), currency: true },
      ].filter((item) => item.value > 0),
      {
        label: 'ACOS',
        value: p.advertisingSales ? (Math.abs(p.advertisingCost || 0) / p.advertisingSales) * 100 : 0,
        percentage: true,
      },
      {
        label: 'TACOS',
        value: p.realACOS,
        percentage: true,
      },
      {
        label: '% Refunds',
        value:
          p.salesRevenue > 0
            ? ((refundDetails.refundedAmount || 0) / p.salesRevenue) * 100
            : 0,
        percentage: true,
      },
      {
        label: 'Margin',
        value: p.margin,
        percentage: true,
      },
      {
        label: 'ROI',
        value: p.roi,
        percentage: true,
      },
    ],
  }
}

/* ──────────────────────────────────────────────────────
 * Component
 * ────────────────────────────────────────────────────── */

export const SellerboardProductsTable: React.FC<
  SellerboardProductsTableProps
> = React.memo(
  ({
    products,
    isLoading,
    isFetching,
    searchTerm = '',
    error,
    columns,
    frozenColumnsKey,
    getRowKey,
    getRowClassName,
    defaultSortColumn = 'netProfit',
    pageSize = 20,
    onViewChange,
    footerContent,
    emptyMessage = 'No products found matching your search criteria.',
    fitWindowReserve,
    refundReasonsScope,
    fbaStockScope,
    currency,
    managersOfSku,
  }) => {
    const fit = useFitToViewport<HTMLDivElement>(fitWindowReserve ?? 0, 200)
    const [sortColumn, setSortColumn] = useState<SortColumn>(defaultSortColumn)
    const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
    const [currentPage, setCurrentPage] = useState(1)
    const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
    const itemsPerPage = pageSize
    // The frozen Product column: drag the handle on its right edge to widen or narrow it (300 is the least its image and SKU need)
    const productColumn = useColumnResize({ initial: 360, min: 300, max: 760, storageKey: 'profit-products-name-column-width' })
    // Phones: the frozen Product column would fill the screen and hide every other column, so it scrolls with the row and is narrower
    const compact = useMediaQuery('(max-width: 767px)')
    const productColumnStyle = columnWidthStyle(compact ? 220 : productColumn.width)
    const { frozen, resize: frozenBlock } = useFrozenColumns(FROZEN_WIDTHS, frozenColumnsKey ?? 'products-frozen-width')
    // phones: frozen columns would fill the screen, so they scroll with the row
    const isFrozen = (index: number) => Boolean(frozenColumnsKey) && !compact && index < FROZEN_WIDTHS.length
    const managersOfRow = (product: ProductWithChildren): string[] => {
      if (!managersOfSku) return []
      const skus = product.children?.length ? product.children.map((child) => child.sku) : [product.sku]
      return [...new Set(skus.flatMap(managersOfSku))]
    }
    const rowKeyOf = (row: any): string => (getRowKey ? getRowKey(row) : row.sku)

    // Preserve previous products so search refetches don't drop data to undefined
    const previousProductsRef = useRef<ProductProfitBreakdown[] | undefined>(products)
    if (products !== undefined) {
      previousProductsRef.current = products
    }
    const activeProducts = products ?? previousProductsRef.current

    // Let the Ask AI assistant see this table's real numbers (top sellers first)
    useAiContext({
      pageName: columns
        ? 'Profit by product and channel listing'
        : 'Profit by product (sales, ads, fees, COGS, profit)',
      data: columns
        ? []
        : (activeProducts ?? [])
        .slice()
        .sort((x, y) => (y.salesRevenue || 0) - (x.salesRevenue || 0))
        .slice(0, 30)
        .map((x) => ({
          sku: x.sku,
          title: x.productTitle,
          units: x.unitsSold,
          sales: x.salesRevenue,
          ads: x.advertisingCost,
          refunds: x.totalRefunds,
          fees: x.totalFees,
          cogs: x.totalCOGS,
          netProfit: x.netProfit,
          margin: x.margin,
          roi: x.roi,
          realACOS: x.realACOS,
        })),
    })

    // Auto-expand parent rows when search is active
    useEffect(() => {
      if (searchTerm.trim() && activeProducts && activeProducts.length > 0) {
        const parentSkusToExpand = new Set<string>()

        activeProducts.forEach((product) => {
          const p = product as ProductWithChildren
          if (p.children && p.children.length > 0) {
            parentSkusToExpand.add(rowKeyOf(p))
          }
        })

        setExpandedRows(parentSkusToExpand)
      }
    }, [activeProducts, searchTerm])

    // A marketplace group opens with its products showing, as in Sellerboard
    useEffect(() => {
      const marketplaceKeys = (activeProducts ?? []).filter((product) => product.groupType === 'marketplace').map((product) => rowKeyOf(product))
      if (marketplaceKeys.length > 0) setExpandedRows((previous) => new Set([...previous, ...marketplaceKeys]))
    }, [activeProducts])

    const [productStat, setProductStat] = useState<{
      data: StatModalData
      anchorRect: DOMRect
      currency: string
    } | null>(null)

    const [refundTarget, setRefundTarget] = useState<{ product: ProductProfitBreakdown; anchor: HTMLElement } | null>(null)
    const closeRefunds = useCallback(() => setRefundTarget(null), [])

    const toggleRow = useCallback((sku: string) => {
      setExpandedRows((previous) => {
        const next = new Set(previous)
        if (next.has(sku)) {
          next.delete(sku)
        } else {
          next.add(sku)
        }
        return next
      })
    }, [])

    const handleSort = useCallback(
      (column: SortColumn) => {
        if (sortColumn === column) {
          setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
        } else {
          setSortColumn(column)
          setSortDirection('desc')
        }
      },
      [sortColumn, sortDirection]
    )

    const sortedProducts = useMemo(() => {
      if (!activeProducts) return []

      const result = [...activeProducts] as ProductWithChildren[]
      const customSortValue = columns?.find((column) => column.id === sortColumn)?.sortValue

      result.sort((a, b) => {
        let aVal: number | string = 0
        let bVal: number | string = 0

        if (columns) {
          if (!customSortValue) return 0
          aVal = customSortValue(a)
          bVal = customSortValue(b)
          if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
          if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
          return 0
        }

        switch (sortColumn) {
          case 'name':
            aVal = a.productTitle || ''
            bVal = b.productTitle || ''
            break
          case 'units':
            aVal = a.unitsSold || 0
            bVal = b.unitsSold || 0
            break
          case 'refunds':
            aVal = a.totalRefunds || 0
            bVal = b.totalRefunds || 0
            break
          case 'refundPct':
            aVal = refundRateOf(a)
            bVal = refundRateOf(b)
            break
          case 'manager':
            aVal = managersOfRow(a).join(', ').toLowerCase()
            bVal = managersOfRow(b).join(', ').toLowerCase()
            break
          case 'sales':
            aVal = a.salesRevenue || 0
            bVal = b.salesRevenue || 0
            break
          case 'promo':
            aVal = a.promoRebates || 0
            bVal = b.promoRebates || 0
            break
          case 'ads':
            aVal = a.advertisingCost || 0
            bVal = b.advertisingCost || 0
            break
          case 'refundCost':
            aVal = a.refundCost || 0
            bVal = b.refundCost || 0
            break
          case 'amazonFees':
            aVal = a.totalFees || 0
            bVal = b.totalFees || 0
            break
          case 'cogs':
            aVal = a.totalCOGS || 0
            bVal = b.totalCOGS || 0
            break
          case 'grossProfit':
            aVal = a.grossProfit || 0
            bVal = b.grossProfit || 0
            break
          case 'netProfit':
            aVal = a.netProfit || 0
            bVal = b.netProfit || 0
            break
          case 'margin':
            aVal = a.margin || 0
            bVal = b.margin || 0
            break
          case 'roi':
            aVal = a.roi || 0
            bVal = b.roi || 0
            break
          case 'bsr': {
            // A lower number is a better rank; products without one always sort last
            const unranked = sortDirection === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
            aVal = a.salesRank ?? unranked
            bVal = b.salesRank ?? unranked
            break
          }
          case 'storageFee':
            aVal = storageFeeOf(a)
            bVal = storageFeeOf(b)
            break
          case 'netAfterStorage':
            aVal = netAfterStorageOf(a)
            bVal = netAfterStorageOf(b)
            break
          case 'adSales':
            aVal = a.advertisingSales || 0
            bVal = b.advertisingSales || 0
            break
          case 'tacos':
            aVal = tacosOf(a)
            bVal = tacosOf(b)
            break
          case 'acos':
            // No ad sales has no ACOS: those rows sort below every real figure
            aVal = acosOf(a) ?? -Infinity
            bVal = acosOf(b) ?? -Infinity
            break
        }

        if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
        if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
        return 0
      })

      // Grouped rows first, rows with no parent last (a stable sort keeps the chosen column order inside each part)
      result.sort((a, b) => Number(a.groupType === 'standalone') - Number(b.groupType === 'standalone'))

      return result
    }, [activeProducts, sortColumn, sortDirection, columns, managersOfSku])

    const paginatedProducts = useMemo(() => {
      const startIndex = (currentPage - 1) * itemsPerPage
      return sortedProducts.slice(
        startIndex,
        startIndex + itemsPerPage
      )
    }, [sortedProducts, currentPage])

    const totalPages = Math.ceil(sortedProducts.length / itemsPerPage)

    // Fewer rows than before (another date or filter) can leave the page past the last one: an empty table
    useEffect(() => {
      if (currentPage > 1 && currentPage > totalPages) setCurrentPage(Math.max(1, totalPages))
    }, [currentPage, totalPages])

    useEffect(() => {
      onViewChange?.({ keys: sortedProducts.map(rowKeyOf), page: currentPage })
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sortedProducts, currentPage])

    // One stock lookup for every product on the page, children included (they show when expanded)
    const pageSkus = useMemo(
      () => (fbaStockScope ? [...new Set(paginatedProducts.flatMap((product) => [product.sku, ...(product.children ?? []).map((child) => child.sku)]))] : []),
      [fbaStockScope, paginatedProducts]
    )
    const { data: fbaStock } = useGetFbaStockQuery({ skus: pageSkus, marketplace: fbaStockScope?.marketplace }, { skip: pageSkus.length === 0 })
    const fbaStockBySku = useMemo(() => new Map((fbaStock ?? []).map((row) => [row.sku, row])), [fbaStock])
    const [fbaTarget, setFbaTarget] = useState<{ stock: FbaStockSummary; cogsRate: number | null; anchor: HTMLElement } | null>(null)
    const closeFbaStock = useCallback(() => setFbaTarget(null), [])

    const SortIcon: React.FC<{ column: SortColumn }> = ({ column }) => (
      <span className="ml-1 inline-block text-xs">
        {sortColumn === column ? (
          sortDirection === 'asc' ? '▲' : '▼'
        ) : (
          <span className="text-text-muted">⇅</span>
        )}
      </span>
    )

    const renderColumnsRow = (row: any, isChild = false): React.ReactNode => {
      const key = rowKeyOf(row)
      const isExpanded = expandedRows.has(key)
      const hasChildren = !!row.children?.length

      return (
        <React.Fragment key={key}>
          <TableRow
            className={cn(
              'group/row hover:bg-surface-secondary transition-colors',
              isChild && 'bg-surface-secondary/30',
              getRowClassName?.(row)
            )}
          >
            {columns!.map((column, index) => (
              <TableCell
                key={column.id}
                style={isFrozen(index) ? frozen.cell(index).style : undefined}
                className={cn(
                  'px-4 py-3 align-middle',
                  column.align === 'left' && 'text-left',
                  column.align === 'center' && 'text-center',
                  (!column.align || column.align === 'right') && 'text-right whitespace-nowrap',
                  // the frozen cell is solid, so it takes the row's tint itself
                  isFrozen(index) && [frozen.cell(index).className, getRowClassName?.(row)]
                )}
              >
                {column.render(row, {
                  isChild,
                  isExpanded,
                  hasChildren,
                  toggle: () => toggleRow(key),
                })}
              </TableCell>
            ))}
          </TableRow>

          {isExpanded && row.children?.map((child: any) => renderColumnsRow(child, true))}
        </React.Fragment>
      )
    }

    const renderProductRow = (
      product: ProductWithChildren,
      isChild = false
    ) => {
      const isExpanded = expandedRows.has(product.sku)
      const refundCount = product.totalRefunds || 0

      return (
        <React.Fragment key={product.sku}>
          <TableRow
            className={`
              group/row
              hover:bg-surface-secondary
              transition-colors
              ${isChild ? 'bg-surface-secondary/30' : ''}
            `}
          >
            {/* Product Column: frozen on the left with a solid background (the row's own tint is see-through) so the
                other columns pass under it; it follows the row's hover colour */}
            <TableCell
              // Inline rather than the `sticky` class: the global `td.sticky` rule would lift it to the header's level (z-20)
              style={compact ? productColumnStyle : { position: 'sticky', left: 0, zIndex: 10, ...productColumnStyle }}
              // Solid white for parents and children alike (surface-secondary is not a colour in the theme, so it painted nothing and
              // the columns scrolling underneath showed through); hover uses an opaque shade for the same reason
              // Only the right edge takes the full-strength colour: `border-border` would also recolour the bottom edge, so the row's line looked stronger under this cell than under the rest
              className={cn('border-r border-r-border bg-surface text-left px-4 py-3 transition-colors group-hover/row:bg-secondary-50', compact && '!max-w-[220px]')}
            >
              <ProductIdentityCell
                product={product}
                isChild={isChild}
                isExpanded={isExpanded}
                onToggle={product.children?.length ? () => toggleRow(product.sku) : undefined}
                titleInTooltip
                fullSku
                currency={currency}
                // Every product row shows its FBA stock, 0 included, once the lookup has answered; parent rows never do
                fbaStock={(product.children?.length ?? 0) === 0 ? (fbaStockBySku.get(product.sku) ?? null) : null}
                onFbaStockClick={
                  fbaStockScope
                    ? (anchor) => {
                        const stock = fbaStockBySku.get(product.sku)
                        if (stock) setFbaTarget({ stock, cogsRate: product.cogsRate ?? null, anchor })
                      }
                    : undefined
                }
              />
            </TableCell>

            {/* Manager */}
            {managersOfSku && (
              <TableCell className="text-left px-4 py-3 min-w-[140px]">
                <ManagerCell names={managersOfRow(product)} />
              </TableCell>
            )}

            {/* Sales */}
            <TableCell className="text-center font-medium whitespace-nowrap px-4 py-3">
              {formatCurrency(product.salesRevenue || 0)}
            </TableCell>

            {/* Units */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatNumber(product.unitsSold || 0, 0)}
            </TableCell>

            {/* Refunds */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {refundCount > 0 && refundReasonsScope ? (
                <button
                  type="button"
                  onClick={(e) => setRefundTarget({ product, anchor: e.currentTarget })}
                  className="text-primary-600 hover:text-primary-700 hover:underline"
                  aria-label={`Refunds by reason for ${product.sku}`}
                >
                  {formatNumber(refundCount, 0)}
                </button>
              ) : (
                formatNumber(refundCount, 0)
              )}
            </TableCell>

            {/* Refund % */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatPercentage(refundRateOf(product))}
            </TableCell>

            {/* Refund Cost */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatCurrency(Math.abs(product.refundCost || 0))}
            </TableCell>

            {/* Promo */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatCurrency(Math.abs(product.promoRebates || 0))}
            </TableCell>

            {/* COGS */}
            <TableCell className="text-center text-danger-600 whitespace-nowrap px-4 py-3">
              -{formatCurrency(Math.abs(product.totalCOGS || 0))}
            </TableCell>

            {/* Gross Profit */}
            <TableCell className={`text-center font-medium whitespace-nowrap px-4 py-3 ${profitTone(product.grossProfit)}`}>
              {formatCurrency(product.grossProfit || 0)}
            </TableCell>

            {/* Amazon Fees */}
            <TableCell className="text-center text-danger-600 whitespace-nowrap px-4 py-3">
              -{formatCurrency(Math.abs(product.totalFees || 0))}
            </TableCell>

            {/* Ads */}
            <TableCell className="text-center text-danger-600 whitespace-nowrap px-4 py-3">
              -{formatCurrency(Math.abs(product.advertisingCost || 0))}
            </TableCell>

            {/* Net Profit */}
            <TableCell className={`text-center font-semibold whitespace-nowrap px-4 py-3 ${profitTone(product.netProfit)}`}>
              {formatCurrency(product.netProfit || 0)}
            </TableCell>

            {/* Storage Fee: estimated, shown only (not deducted from gross or net profit) */}
            <TableCell className="text-center text-warning-600 whitespace-nowrap px-4 py-3">
              {formatCurrency(storageFeeOf(product))}
            </TableCell>

            {/* Net Profit After Storage */}
            <TableCell className={`text-center whitespace-nowrap px-4 py-3 ${profitTone(netAfterStorageOf(product))}`}>
              {formatCurrency(netAfterStorageOf(product))}
            </TableCell>

            {/* Ads Spend Sales: sales Amazon attributes to the ads */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatCurrency(product.advertisingSales || 0)}
            </TableCell>

            {/* Margin */}
            <TableCell className={`text-center whitespace-nowrap px-4 py-3 ${lossTone(product.margin)}`}>
              {formatPercentage(product.margin || 0)}
            </TableCell>

            {/* TACOS */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {formatPercentage(tacosOf(product))}
            </TableCell>

            {/* ACOS */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {acosOf(product) === null ? <span className="text-text-muted">—</span> : formatPercentage(acosOf(product) as number)}
            </TableCell>

            {/* ROI */}
            <TableCell className={`text-center whitespace-nowrap px-4 py-3 ${lossTone(product.roi)}`}>
              {formatPercentage(product.roi || 0)}
            </TableCell>

            {/* BSR: Amazon's Best Sellers Rank in the main category, with its name and the sub-category rank below */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              {product.salesRank ? (
                <div className="flex flex-col items-end leading-tight" title={[product.salesRankCategory && `#${product.salesRank.toLocaleString('en-US')} in ${product.salesRankCategory}`, product.salesSubRank && `#${product.salesSubRank.toLocaleString('en-US')} in ${product.salesSubRankCategory ?? 'sub-category'}`].filter(Boolean).join('\n')}>
                  <span className="font-medium">#{product.salesRank.toLocaleString('en-US')}</span>
                  {product.salesRankCategory && <span className="max-w-[140px] truncate text-[11px] text-text-muted">{product.salesRankCategory}</span>}
                </div>
              ) : (
                <span className="text-text-muted">—</span>
              )}
            </TableCell>

            {/* Info */}
            <TableCell className="text-center whitespace-nowrap px-4 py-3">
              <button
                onClick={(e) => {
                  const rect = (
                    e.currentTarget as HTMLElement
                  ).getBoundingClientRect()
                  const marketCurrency =
                    product.marketplace?.toUpperCase() === 'US' ||
                    product.marketplace?.toUpperCase() === 'USA'
                      ? 'USD'
                      : 'CAD'

                  setProductStat({
                    data: buildProductStatData(product),
                    anchorRect: rect,
                    currency: marketCurrency,
                  })
                }}
                className="text-primary-600 hover:text-primary-700 text-sm font-medium"
              >
                More
              </button>
            </TableCell>
          </TableRow>

          {/* Children */}
          {isExpanded &&
            product.children?.map((child) => renderProductRow(child, true))}
        </React.Fragment>
      )
    }

    const showInitialLoading = isLoading || (isFetching && (!activeProducts || activeProducts.length === 0))
    const isTableEmpty = showInitialLoading || error || !paginatedProducts.length

    // Loading / error / no rows: shown over the visible part of the table (below the header), never as a cell as wide
    // as every column, so it stays centred in view however far the table scrolls
    const stateMessage = showInitialLoading ? (
      <div className="flex flex-col items-center gap-2">
        <Spinner />
        <span className="text-xs font-medium text-text-muted">Loading products...</span>
      </div>
    ) : error ? (
      <span className="text-danger-600 font-medium">Failed to load products. Please try again.</span>
    ) : !paginatedProducts.length ? (
      <span className="text-text-muted">{emptyMessage}</span>
    ) : null

    return (
      // data-ai-registered: the AI already gets this table via useAiContext, skip the DOM copy
      <div className="w-full space-y-4 relative min-h-[400px]" data-ai-registered>
        {/* Single Refetch Backdrop Overlay */}
        {isFetching && !showInitialLoading && activeProducts && activeProducts.length > 0 && (
          <div className="absolute inset-0 bg-surface/65 backdrop-blur-[1px] z-30 flex items-center justify-center rounded-lg transition-opacity duration-200">
            <div className="flex flex-col items-center gap-2">
              <Spinner />
              <span className="text-xs font-medium text-text-muted">
                Updating products...
              </span>
            </div>
          </div>
        )}

        {fbaTarget && <FbaStockPopover stock={fbaTarget.stock} cogsRate={fbaTarget.cogsRate} anchor={fbaTarget.anchor} onClose={closeFbaStock} />}

        {refundTarget && refundReasonsScope && (
          <RefundReasonsPopover
            product={refundTarget.product}
            scope={refundReasonsScope}
            anchor={refundTarget.anchor}
            onClose={closeRefunds}
          />
        )}

        <StatModal
          isOpen={!!productStat}
          onClose={() => setProductStat(null)}
          data={productStat?.data || null}
          currency={productStat?.currency || 'CAD'}
          anchorRect={productStat?.anchorRect || null}
        />

        {/* Scroll Container: the only scroller (the table's own wrapper does not scroll), so its scrollbars sit on its edges.
            The vertical track starts under the sticky header row (h-12), so the bar never runs beside the header. */}
        <div className="relative">
        <div ref={fitWindowReserve === undefined ? undefined : fit.ref} style={fitWindowReserve === undefined ? undefined : fit.style} className={cn('w-full overflow-y-auto overflow-x-auto border border-border rounded-lg shadow-sm flex flex-col [&::-webkit-scrollbar-track:vertical]:mt-12', fitWindowReserve === undefined ? 'h-[500px] max-h-[calc(100vh-280px)] min-h-[400px]' : 'relative min-h-[200px]')}>
          <Table wrapperClassName="overflow-visible" className="min-w-full border-separate border-spacing-0">
            <TableHeader className="sticky top-0 z-20 bg-surface shadow-sm">
              {columns ? (
                <TableRow className="bg-surface h-12">
                  {columns.map((column, index) => (
                    <TableHead
                      key={column.id}
                      style={isFrozen(index) ? frozen.head(index).style : { minWidth: column.minWidth }}
                      className={cn(
                        '!max-w-none sticky top-0 z-20 bg-surface py-3 px-4 border-b border-border align-middle',
                        column.sortValue && 'cursor-pointer hover:bg-surface-secondary',
                        column.align === 'left' && 'text-left',
                        column.align === 'center' && 'text-center',
                        (!column.align || column.align === 'right') && 'text-right',
                        isFrozen(index) && frozen.head(index).className
                      )}
                      onClick={column.sortValue ? () => handleSort(column.id) : undefined}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-1 font-semibold text-xs tracking-wider uppercase whitespace-nowrap',
                          column.align === 'left' && 'justify-start',
                          column.align === 'center' && 'justify-center',
                          (!column.align || column.align === 'right') && 'justify-end'
                        )}
                      >
                        <span>{column.header}</span>
                        {column.sortValue && <SortIcon column={column.id} />}
                      </div>
                      {isFrozen(index) && index === FROZEN_WIDTHS.length - 1 && (
                        // a drag (or its click) on the handle must not sort the column
                        <span onClick={(event) => event.stopPropagation()}>
                          <ColumnResizeHandle resize={frozenBlock} column="frozen" prominent />
                        </span>
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ) : (
              <TableRow className="bg-surface h-12">
                {/* Product Column: frozen on the left, so the other columns slide under it when the table scrolls sideways.
                    Every sticky header is forced to z-30 by a global rule, so this one is lifted above them (else the next
                    headers, later in the DOM, paint over it) */}
                <TableHead
                  className={cn("!max-w-none sticky top-0 [&&&&]:!z-40 bg-surface group cursor-pointer hover:bg-surface-secondary text-left py-3 px-4 border-b border-r border-border align-middle", compact ? "!max-w-[220px]" : "left-0")}
                  style={productColumnStyle}
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center justify-start gap-1 font-semibold text-xs tracking-wider uppercase whitespace-nowrap">
                    <span>Product</span>
                    <SortIcon column="name" />
                  </div>
                  <HeaderTooltip columnKey="name" />
                  {!compact && <ColumnResizeHandle resize={productColumn} column="Product" />}
                </TableHead>

                {/* Manager Column */}
                {managersOfSku && (
                  <TableHead
                    className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-left min-w-[140px] py-3 px-4 border-b border-border align-middle"
                    onClick={() => handleSort('manager')}
                  >
                    <div className="flex items-center justify-start gap-1 font-semibold text-xs tracking-wider uppercase leading-tight">
                      <span className="min-w-0">Manager</span>
                      <SortIcon column="manager" />
                    </div>
                    <HeaderTooltip columnKey="manager" />
                  </TableHead>
                )}

                {/* Sales Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[120px] min-w-[120px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('sales')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Sales</span>
                    <SortIcon column="sales" />
                  </div>
                  <HeaderTooltip columnKey="sales" />
                </TableHead>

                {/* Units Sold Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('units')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Units Sold</span>
                    <SortIcon column="units" />
                  </div>
                  <HeaderTooltip columnKey="units" />
                </TableHead>

                {/* Refunds Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('refunds')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Refund Units</span>
                    <SortIcon column="refunds" />
                  </div>
                  <HeaderTooltip columnKey="refunds" />
                </TableHead>

                {/* Refund % Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[100px] min-w-[100px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('refundPct')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Refund %</span>
                    <SortIcon column="refundPct" />
                  </div>
                  <HeaderTooltip columnKey="refundPct" />
                </TableHead>

                {/* Refund Cost Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('refundCost')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Refund Cost</span>
                    <SortIcon column="refundCost" />
                  </div>
                  <HeaderTooltip columnKey="refundCost" />
                </TableHead>

                {/* Promo Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[100px] min-w-[100px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('promo')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Promo</span>
                    <SortIcon column="promo" />
                  </div>
                  <HeaderTooltip columnKey="promo" />
                </TableHead>

                {/* COGS Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('cogs')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Cost of Goods</span>
                    <SortIcon column="cogs" />
                  </div>
                  <HeaderTooltip columnKey="cogs" />
                </TableHead>

                {/* Gross Profit Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('grossProfit')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Gross Profit</span>
                    <SortIcon column="grossProfit" />
                  </div>
                  <HeaderTooltip columnKey="grossProfit" />
                </TableHead>

                {/* Amazon Fees Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('amazonFees')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Amazon Fees</span>
                    <SortIcon column="amazonFees" />
                  </div>
                  <HeaderTooltip columnKey="amazonFees" />
                </TableHead>

                {/* Ads Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[100px] min-w-[100px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('ads')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Ads</span>
                    <SortIcon column="ads" />
                  </div>
                  <HeaderTooltip columnKey="ads" />
                </TableHead>

                {/* Net Profit Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[190px] min-w-[190px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('netProfit')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Net Profit Before Storage</span>
                    <SortIcon column="netProfit" />
                  </div>
                  <HeaderTooltip columnKey="netProfit" />
                </TableHead>

                {/* Storage Fee Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[110px] min-w-[110px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('storageFee')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Storage Fee</span>
                    <SortIcon column="storageFee" />
                  </div>
                  <HeaderTooltip columnKey="storageFee" />
                </TableHead>

                {/* Net Profit After Storage Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[160px] min-w-[160px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('netAfterStorage')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Net Profit After Storage</span>
                    <SortIcon column="netAfterStorage" />
                  </div>
                  <HeaderTooltip columnKey="netAfterStorage" />
                </TableHead>

                {/* Ads Spend Sales Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[124px] min-w-[124px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('adSales')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Ads Spend Sales</span>
                    <SortIcon column="adSales" />
                  </div>
                  <HeaderTooltip columnKey="adSales" />
                </TableHead>

                {/* Margin Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[96px] min-w-[96px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('margin')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">Margin</span>
                    <SortIcon column="margin" />
                  </div>
                  <HeaderTooltip columnKey="margin" />
                </TableHead>

                {/* TACOS Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[96px] min-w-[96px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('tacos')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">TACOS</span>
                    <SortIcon column="tacos" />
                  </div>
                  <HeaderTooltip columnKey="tacos" />
                </TableHead>

                {/* ACOS Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[96px] min-w-[96px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('acos')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">ACOS</span>
                    <SortIcon column="acos" />
                  </div>
                  <HeaderTooltip columnKey="acos" />
                </TableHead>

                {/* ROI Column */}
                <TableHead
                  className="!max-w-none sticky top-0 z-20 bg-surface group relative cursor-pointer hover:bg-surface-secondary text-center w-[96px] min-w-[96px] py-3 px-4 border-b border-border align-middle"
                  onClick={() => handleSort('roi')}
                >
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase text-center leading-tight">
                    <span className="min-w-0">ROI</span>
                    <SortIcon column="roi" />
                  </div>
                  <HeaderTooltip columnKey="roi" />
                </TableHead>

                {/* BSR Column */}
                <TableHead className="!max-w-none sticky top-0 z-20 bg-surface group relative text-center min-w-[90px] py-3 px-4 border-b border-border align-middle">
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase whitespace-nowrap">
                    <span>BSR</span>
                  </div>
                  <HeaderTooltip columnKey="bsr" />
                </TableHead>

                {/* Info Column */}
                <TableHead className="!max-w-none sticky top-0 z-20 bg-surface group relative text-center min-w-[90px] py-3 px-4 border-b border-border align-middle">
                  <div className="flex items-center justify-center gap-1 font-semibold text-xs tracking-wider uppercase whitespace-nowrap">
                    <span>Info</span>
                  </div>
                  <HeaderTooltip columnKey="info" />
                </TableHead>
              </TableRow>
              )}
            </TableHeader>

            <TableBody>
              {!isTableEmpty &&
                paginatedProducts.map((product) =>
                  columns ? renderColumnsRow(product) : renderProductRow(product)
                )}
            </TableBody>
          </Table>
        </div>
          {stateMessage && (
            <div className="absolute inset-x-0 top-12 bottom-0 flex items-center justify-center pointer-events-none text-center px-6">
              {stateMessage}
            </div>
          )}
        </div>

        {(totalPages > 1 || footerContent) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-text-muted">
              {typeof footerContent === 'function'
                ? footerContent({
                    from: sortedProducts.length ? (currentPage - 1) * itemsPerPage + 1 : 0,
                    to: Math.min(currentPage * itemsPerPage, sortedProducts.length),
                    total: sortedProducts.length,
                  })
                : footerContent ?? (
                <>
                  Showing {(currentPage - 1) * itemsPerPage + 1} to{' '}
                  {Math.min(
                    currentPage * itemsPerPage,
                    sortedProducts.length
                  )}{' '}
                  of {sortedProducts.length} products
                </>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </Button>

              <div className="flex items-center gap-1">
                {Array.from(
                  { length: Math.min(5, totalPages) },
                  (_, i) => {
                    let pageNum
                    if (totalPages <= 5) {
                      pageNum = i + 1
                    } else if (currentPage <= 3) {
                      pageNum = i + 1
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i
                    } else {
                      pageNum = currentPage - 2 + i
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                          currentPage === pageNum
                            ? 'bg-primary-600 text-white'
                            : 'text-text-muted hover:bg-surface-secondary hover:text-text-primary'
                        }`}
                      >
                        {pageNum}
                      </button>
                    )
                  }
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    )
  }
)