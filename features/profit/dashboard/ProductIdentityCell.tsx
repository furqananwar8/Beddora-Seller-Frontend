'use client'

import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { TrendingUp } from 'lucide-react'
import { isReorderSoon } from './components/FbaStockPopover'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { Tooltip } from '@/design-system/tooltips'
import { formatCurrency, formatMoneyIn } from '@/utils/format'
import { amazonProductUrl, marketplaceName } from '@/utils/marketplaces'

/** The product fields the cell shows (a ProductProfitBreakdown row has them all). */
export interface ProductIdentity {
  sku: string
  asin?: string | null
  productTitle?: string | null
  imageUrl?: string | null
  marketplace?: string
  salesRevenue?: number
  unitsSold?: number
  cogsRate?: number | null
  promoRebates?: number
  /** Set on a group row other than a parent (brand, supplier, ...): the group's name. */
  groupLabel?: string
  groupType?: string
  children?: unknown[]
}

interface ProductIdentityCellProps {
  product: ProductIdentity
  isChild?: boolean
  isExpanded?: boolean
  /** Expands the row's children; without it no expand arrow is shown. */
  onToggle?: () => void
  /** Shows the product description (its title) on hover of the product instead of in the row. */
  titleInTooltip?: boolean
  /** Shows price per unit, COGS and promo under the identity. Defaults to on; never on a parent row (it has children). */
  showUnitStats?: boolean
  /** The row's FBA stock; when given with `onFbaStockClick`, an "FBA stock: N" link opens its details. */
  fbaStock?: { fbaStock: number; regions: number; daysUntilNextOrder?: number | null } | null
  onFbaStockClick?: (anchor: HTMLElement) => void
  /** The report's currency (CAD, USD...): price and COGS show its symbol, e.g. C$. */
  currency?: string
  /** Shows the whole SKU: a wider cell, and a long SKU wraps instead of being cut off with an ellipsis. */
  fullSku?: boolean
}

/** Opens the product's Amazon page in a new tab; plain text when there is no ASIN to link to. */
const AmazonLink: React.FC<{ asin?: string | null; marketplace?: string; children: React.ReactNode }> = ({ asin, marketplace, children }) =>
  asin ? (
    <a
      href={amazonProductUrl(asin, marketplace)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className="hover:text-primary-600 hover:underline"
    >
      {children}
    </a>
  ) : (
    <>{children}</>
  )

const PREVIEW_SIZE = 220
const PREVIEW_GAP = 8

/** The full-size version of an Amazon image: drops a size suffix such as `._SL75_` (other URLs stay as they are). */
const fullSizeImageUrl = (url: string) => url.replace(/\._[A-Z]{2}[^./]*_(?=\.[a-z]+$)/i, '')

/**
 * A product thumbnail that shows a larger preview to its top-right on hover. The preview is fixed to the viewport
 * (in a portal), so a scrolling table does not clip it; it flips to the left when there is no room on the right.
 */
const ProductThumbnail: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)

  const left = anchor
    ? anchor.right + PREVIEW_GAP + PREVIEW_SIZE <= window.innerWidth - 8
      ? anchor.right + PREVIEW_GAP
      : Math.max(8, anchor.left - PREVIEW_GAP - PREVIEW_SIZE)
    : 0
  const top = anchor ? Math.min(Math.max(8, anchor.top - PREVIEW_SIZE + anchor.height), window.innerHeight - PREVIEW_SIZE - 8) : 0

  return (
    <>
      {/* Multiply blend: the photo's white background takes the row's colour (e.g. a status tint) instead of a white box */}
      <img
        src={src}
        alt={alt}
        onMouseEnter={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setAnchor(null)}
        className="w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal"
      />
      {anchor &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[60] rounded-lg border border-border bg-white p-2 shadow-xl"
            style={{ left, top, width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
          >
            <img
              src={fullSizeImageUrl(src)}
              alt=""
              onError={(event) => {
                if (event.currentTarget.src !== src) event.currentTarget.src = src
              }}
              className="h-full w-full object-contain"
            />
          </div>,
          document.body
        )}
    </>
  )
}

/**
 * The products table's product cell: image, marketplace and SKU, ASIN, title, then price per unit, COGS and promo.
 * Shared by the built-in Amazon columns and by pages that build their own columns on SellerboardProductsTable.
 */
export function ProductIdentityCell({ product, isChild = false, isExpanded = false, onToggle, titleInTooltip = false, showUnitStats = true, fbaStock, onFbaStockClick, currency, fullSku = false }: ProductIdentityCellProps) {
  // A parent's per-unit figures blend its children (often 0 when costs sit on the children): each child shows its own
  const isParentRow = !isChild && (product.children?.length ?? 0) > 0
  // A variation (child, or a SKU on its own row) shows "ASIN · SKU" over its title; a parent or group row shows its ASIN over its title
  const variantLayout = isChild || (product.children?.length ?? 0) === 0
  const unitStatsShown = showUnitStats && !isParentRow
  const fbaStockLink =
    fbaStock && onFbaStockClick ? (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onFbaStockClick(event.currentTarget)
        }}
        className={`inline-flex items-center gap-1 hover:text-primary-600 hover:underline ${isReorderSoon(fbaStock) ? 'text-warning-600' : ''}`}
        aria-label={`FBA stock details for ${product.sku}`}
      >
        <TrendingUp className="h-3 w-3 shrink-0" aria-hidden />
        FBA stock{fbaStock.regions > 1 ? ` (${fbaStock.regions} regions)` : ''}: {fbaStock.fbaStock.toLocaleString('en-CA')}
      </button>
    ) : null
  const isMarketplaceGroup = product.groupType === 'marketplace' && !!product.marketplace
  const details = product.groupLabel ? (
    <div className="min-w-0 flex-1 max-w-[220px]">
      <div className="font-medium text-text-primary text-sm truncate">{isMarketplaceGroup ? marketplaceName(product.marketplace) : product.groupLabel}</div>
      {/* A marketplace is the flag and its name, as Sellerboard shows it; the other groups say how many products they hold */}
      {!isMarketplaceGroup && <div className="text-xs text-text-muted mt-1">{product.children?.length ?? 0} products</div>}
    </div>
  ) : isParentRow ? (
    // A parent is the listing, not a SKU: its ASIN (linked) over its own title, as Sellerboard shows it
    <div className="min-w-0 flex-1 max-w-[460px] overflow-hidden">
      <div className="text-xs mb-1 flex gap-1.5 items-center truncate">
        <span className="font-medium text-primary-600">
          <AmazonLink asin={product.asin} marketplace={product.marketplace}>{product.asin || product.sku}</AmazonLink>
        </span>
      </div>
      <div className="font-medium text-text-primary text-sm line-clamp-2 break-words" title={product.productTitle ?? undefined}>
        {product.productTitle || '-'}
      </div>
    </div>
  ) : (
    <div className={`min-w-0 flex-1 ${fullSku ? 'max-w-[460px] overflow-hidden' : fbaStockLink ? 'max-w-[280px]' : 'max-w-[220px]'}`}>
      {variantLayout && (
        // A variation: ASIN and SKU each on a labelled line of their own (SKU shown whole), then the title on two lines
        <>
          {product.asin && (
            <div className="flex items-center gap-2 text-xs">
              <span className="w-7 shrink-0 text-[11px] text-text-muted">ASIN</span>
              <span className="font-mono text-[13px] font-medium text-primary-600">
                <AmazonLink asin={product.asin} marketplace={product.marketplace}>{product.asin}</AmazonLink>
              </span>
              <CopyButton value={product.asin} label="ASIN" />
            </div>
          )}
          <div className="mt-0.5 flex items-start gap-2 text-xs">
            <span className="w-7 shrink-0 text-[11px] text-text-muted">SKU</span>
            <span className="min-w-0 break-all font-mono text-text-secondary">{product.sku}</span>
            <CopyButton value={product.sku} label="SKU" />
          </div>
          <div className="mt-1 mb-0.5 text-sm text-text-primary line-clamp-2 break-words" title={product.productTitle ?? undefined}>
            {product.productTitle || '-'}
          </div>
        </>
      )}

      {!variantLayout && <div className="text-xs text-text-muted mb-1 flex gap-1.5 items-center truncate">
        <MarketplaceFlag marketplace={product.marketplace} />
        {fullSku ? (
          // One line that follows the column's width, with the whole SKU on hover (the column can be dragged narrower)
          <span className="min-w-0 truncate" title={product.sku}>
            <AmazonLink asin={product.asin} marketplace={product.marketplace}>{product.sku}</AmazonLink>
          </span>
        ) : (
          <AmazonLink asin={product.asin} marketplace={product.marketplace}>{product.sku}</AmazonLink>
        )}
      </div>}

      {!variantLayout && product.asin && (
        <div className="text-xs text-text-muted mb-1 truncate">
          <span className="font-semibold text-text-primary">ASIN</span>{' '}
          <AmazonLink asin={product.asin} marketplace={product.marketplace}>{product.asin}</AmazonLink>
        </div>
      )}

      {!variantLayout && !titleInTooltip && (
        <div className="font-medium text-text-primary text-sm mb-1.5 line-clamp-2 break-words">
          {product.productTitle || '-'}
        </div>
      )}

      {unitStatsShown && onFbaStockClick && (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
          <span>{formatMoneyIn((product.salesRevenue || 0) / Math.max(product.unitsSold || 1, 1), currency)}</span>
          <span aria-hidden>·</span>
          <span>COGS: {formatMoneyIn(product.cogsRate || 0, currency)}</span>
          {fbaStockLink && (
            <>
              <span aria-hidden>·</span>
              {fbaStockLink}
            </>
          )}
        </div>
      )}

      {unitStatsShown && !onFbaStockClick && (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <div>
          <span className="text-text-primary font-medium">
            {formatMoneyIn(
              (product.salesRevenue || 0) /
                Math.max(product.unitsSold || 1, 1),
              currency
            )}
          </span>
        </div>

        <div>
          <span className="text-text-muted">COGS </span>
          <span className="text-text-primary font-medium">
            {formatMoneyIn(product.cogsRate || 0, currency)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-text-primary font-medium">
            {formatCurrency(
              Math.abs(product.promoRebates || 0)
            )}
          </span>
          <svg
            className="w-3 h-3 text-danger-600"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 01-1-1 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      </div>
      )}

      {/* Without the price line (unit stats off) the link still shows, on a line of its own */}
      {!unitStatsShown && fbaStockLink && <div className="mt-1">{fbaStockLink}</div>}
    </div>
  )

  const identity = (
    <div className={`flex items-start gap-3 ${fullSku ? 'min-w-0 flex-1' : 'min-w-[280px]'}`}>
      <div className="relative flex-shrink-0">
      {/* The marketplace flag sits on the image corner, so the ASIN and SKU lines start flush left */}
      {!product.groupLabel && <MarketplaceFlag marketplace={product.marketplace} className="absolute -right-1 -top-1 z-10 !h-3 !w-4 !rounded-[3px] ring-1 ring-white shadow-sm" />}
      <div
        className={`w-12 h-12 rounded flex items-center justify-center overflow-hidden ${
          product.imageUrl || isMarketplaceGroup ? '' : 'bg-surface-secondary'
        }`}
      >
        {isMarketplaceGroup ? (
          <MarketplaceFlag marketplace={product.marketplace} className="!w-8 !h-6" />
        ) : product.imageUrl ? (
          <ProductThumbnail src={product.imageUrl} alt={product.productTitle || product.sku || 'Product'} />
        ) : (
          <svg
            className="w-6 h-6 text-text-muted"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        )}
      </div>
      </div>

      {details}
    </div>
  )

  return (
    <div
      className={`
        flex items-start
        ${isChild ? 'pl-7' : ''}
        ${fullSku ? 'min-w-0' : ''}
      `}
    >
      {/* A child row expands too when it has rows of its own (e.g. a product's listings under a parent) */}
      {onToggle && (!isChild || !!product.children?.length) && (
        <button
          type="button"
          onClick={onToggle}
          className="mt-1 mr-1 w-5 h-5 flex items-center justify-center flex-shrink-0 rounded text-text-muted hover:text-text-primary hover:bg-surface-secondary transition-colors"
          aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
        >
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${
              isExpanded ? 'rotate-90' : ''
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      )}

      {titleInTooltip && product.productTitle && !product.groupLabel && !isParentRow && !variantLayout ? (
        <Tooltip content={product.productTitle} side="bottom" multiline className={fullSku ? 'min-w-0 flex-1' : undefined}>
          {identity}
        </Tooltip>
      ) : (
        identity
      )}
    </div>
  )
}
