'use client'

import React from 'react'
import { AlertTriangle } from 'lucide-react'

const TITLE = 'Selling price is below the break-even price: check this price'

/** The Amazon analysis tab opened on a SKU's row, for the icon's link. */
export const amazonAnalysisHref = (country: string, sku: string) => `/breakeven-analysis/amazon?country=${encodeURIComponent(country)}&sku=${encodeURIComponent(sku)}`

/**
 * A warning icon for the top right corner of a SKU cell (the cell is `relative`): the price needs checking. With a `country` it
 * opens that SKU's row on the Amazon analysis tab in a new tab; without one (already on that tab) it only marks the SKU.
 */
export const BelowBreakEvenFlag: React.FC<{ sku: string; country?: string }> = ({ sku, country }) => {
  const icon = <AlertTriangle className="h-4 w-4" aria-hidden />
  const position = 'absolute right-0 top-0 text-danger-600'
  return country ? (
    <a
      href={amazonAnalysisHref(country, sku)}
      target="_blank"
      rel="noopener noreferrer"
      title={`${TITLE} (opens the Amazon analysis in a new tab)`}
      aria-label={`${TITLE}: ${sku}`}
      onClick={(event) => event.stopPropagation()}
      className={`${position} hover:text-danger-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500`}
    >
      {icon}
    </a>
  ) : (
    <span title={TITLE} role="img" aria-label={TITLE} className={position}>
      {icon}
    </span>
  )
}
