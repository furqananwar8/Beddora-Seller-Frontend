'use client'

import React from 'react'

import { Tooltip } from '@/design-system/tooltips'
import { ProductIdentityCell } from '@/features/profit/dashboard/ProductIdentityCell'
import type { ProductTableColumn } from '@/features/profit/dashboard/SellerboardProductsTable'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/format'

import type { ListingBucketId } from '../channelReport.types'
import { amountTone, formatMargin } from '../lib/format'
import { useMoney } from '../lib/money'
import type { ProductRow } from '../lib/productRows'

/**
 * Column config for the Channel Report products table (SellerboardProductsTable `columns` mode).
 * Costs are negative and red; a cost the channel does not report shows italic "n/a".
 */

interface ColumnOptions {
  onLinkProduct: (row: ProductRow) => void
  /** Opens the row's breakdown (same modal as the tiles). */
  onShowDetails: (row: ProductRow) => void
  /** False leaves the Ads column out. */
  showAds: boolean
  /** True adds the Cancelled column (a channel that reports cancelled sales) and says on Sales that they are not in it. */
  showCancelled: boolean
  /** True adds the Tax column (a channel that reports sales tax per listing). */
  showTax: boolean
  /** True adds the Refunds column (a channel whose live report shows refunds apart from sales). */
  showRefunds: boolean
}

/** The Settlement Report's product cell (flag, image, linked SKU / ASIN, title on hover), plus the unlinked badge. */
const ProductCell: React.FC<{
  row: ProductRow
  isChild: boolean
  isExpanded: boolean
  onToggle: () => void
  onLinkProduct: (row: ProductRow) => void
}> = ({ row, isChild, isExpanded, onToggle, onLinkProduct }) => (
  <div>
    <ProductIdentityCell
      product={{
        sku: row.sku,
        asin: row.asin,
        productTitle: row.title,
        imageUrl: row.imageUrl,
        marketplace: row.marketplace ?? undefined,
        children: row.children,
      }}
      isChild={isChild}
      isExpanded={isExpanded}
      onToggle={row.children?.length ? onToggle : undefined}
      titleInTooltip
      showUnitStats={false}
    />
    {row.unlinked && (
      <div className={cn('flex items-center gap-2 mt-1 pl-[60px]', isChild && 'pl-[88px]')}>
        <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded border border-warning-200 bg-warning-50 text-danger-700">
          Not linked · COGS missing
        </span>
        <button
          type="button"
          onClick={() => onLinkProduct(row)}
          className="text-xs text-primary-600 underline hover:text-primary-700"
        >
          Link to product
        </button>
      </div>
    )}
  </div>
)

const Money: React.FC<{ amount: number | null; className?: string }> = ({ amount, className }) => (
  <span className={className}>{useMoney()(amount)}</span>
)

/** Cancelled units as a red badge; hovering says what they were worth and that they are not in Units or Sales. */
const CancelledBadge: React.FC<{ row: ProductRow }> = ({ row }) => {
  const money = useMoney()
  if (row.cancelled.units === 0) return <span className="text-text-muted">–</span>
  return (
    <Tooltip content={`${money(row.cancelled.amount)} cancelled, not counted in Units or Sales`}>
      <span className="px-2 py-0.5 text-xs font-medium rounded bg-danger-50 text-danger-700">{formatNumber(row.cancelled.units, 0)}</span>
    </Tooltip>
  )
}

const RefundBadge: React.FC<{ row: ProductRow }> = ({ row }) => {
  const money = useMoney()
  if (row.refunds === 0 && !row.amounts.refund) return <span className="text-text-muted">-</span>
  return (
    <Tooltip content={`${money(row.amounts.refund)} refunded, not taken off Units or Sales`}>
      <span className="px-2 py-0.5 text-xs font-medium rounded bg-warning-50 text-warning-700">{formatNumber(row.refunds, 0)}</span>
    </Tooltip>
  )
}

const Cost: React.FC<{ amount: number | null }> = ({ amount }) => (
  <Money amount={amount} className={amount === 0 ? 'text-text-primary' : amountTone(amount)} />
)

const costColumn = (id: ListingBucketId, header: string): ProductTableColumn<ProductRow> => ({
  id,
  header,
  align: 'center',
  sortValue: (row) => row.amounts[id] ?? 0,
  render: (row) => <Cost amount={row.amounts[id]} />,
})

export const buildChannelProductColumns = ({
  onLinkProduct,
  onShowDetails,
  showAds,
  showCancelled,
  showTax,
  showRefunds,
}: ColumnOptions): ProductTableColumn<ProductRow>[] => [
  {
    id: 'name',
    header: 'Product / channel SKU',
    align: 'left',
    minWidth: 320,
    sortValue: (row) => row.title.toLowerCase(),
    render: (row, ctx) => (
      <ProductCell
        row={row}
        isChild={ctx.isChild}
        isExpanded={ctx.isExpanded}
        onToggle={ctx.toggle}
        onLinkProduct={onLinkProduct}
      />
    ),
  },
  {
    id: 'units',
    align: 'center',
    header: 'Units',
    sortValue: (row) => row.units,
    render: (row) => formatNumber(row.units, 0),
  },
  {
    id: 'sales',
    align: 'center',
    header: showCancelled ? (
      <Tooltip side="bottom" multiline content="Sales from sold orders only. Cancelled orders are not included; see the Cancelled column.">
        <span className="cursor-help underline decoration-dotted">Sales</span>
      </Tooltip>
    ) : (
      'Sales'
    ),
    sortValue: (row) => row.amounts.sales ?? 0,
    render: (row) => <Money amount={row.amounts.sales} className="font-semibold" />,
  },
  ...(showCancelled
    ? [
        {
          id: 'cancelled',
          align: 'center' as const,
          header: 'Cancelled',
          sortValue: (row: ProductRow) => row.cancelled.units,
          render: (row: ProductRow) => <CancelledBadge row={row} />,
        },
      ]
    : []),
  ...(showRefunds
    ? [
        {
          id: 'refunds',
          align: 'center' as const,
          header: 'Refunds',
          sortValue: (row: ProductRow) => row.refunds,
          render: (row: ProductRow) => <RefundBadge row={row} />,
        },
      ]
    : []),
  ...(showTax
    ? [
        {
          id: 'tax',
          align: 'center' as const,
          header: 'Tax',
          sortValue: (row: ProductRow) => row.tax ?? 0,
          render: (row: ProductRow) => <Money amount={row.tax} />,
        },
      ]
    : []),
  ...(showAds ? [costColumn('ads', 'Ads')] : []),
  costColumn('cogs', 'COGS'),
  {
    id: 'margin',
    align: 'center',
    header: 'Margin',
    sortValue: (row) => row.margin ?? 0,
    render: (row) => formatMargin(row.margin),
  },
  {
    id: 'info',
    header: 'Info',
    align: 'center',
    minWidth: 90,
    render: (row) => (
      <button
        type="button"
        onClick={() => onShowDetails(row)}
        className="text-primary-600 hover:text-primary-700 text-sm font-medium whitespace-nowrap"
      >
        More
      </button>
    ),
  },
]
