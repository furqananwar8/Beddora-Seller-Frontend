'use client'

import React, { useState } from 'react'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import type { ScanFlagSummary } from '@/services/api/scanFlags.api'
import { cn } from '@/utils/cn'

const MAPPINGS_SHOWN = 3
const mapperHref = (channel: string, channelSku: string) => `/dashboard/inventory/sku-mapping?${new URLSearchParams({ channel, search: channelSku })}`

/**
 * The SKU a flag is about, as it is now (the list refetches when a product or a mapping changes): the SKU opens its product
 * in a new tab to fix it; a UPC flag shows the UPC on file (wrong: tinted, missing: an empty tinted box that fills once
 * it is added); a mapping flag lists the channel listings bound to it, each opening the SKU Mapper.
 */
export const FlagSubjectCell: React.FC<{ flag: Pick<ScanFlagSummary, 'type' | 'sku' | 'code' | 'product' | 'mappings'> }> = ({ flag }) => {
  const [expanded, setExpanded] = useState(false)
  if (!flag.sku) return <>{flag.code ?? '-'}</>

  const { product, mappings } = flag
  return (
    <div className="flex flex-col items-center gap-1">
      {product ? (
        <NewTabLink href={`/dashboard/procurement/products/${product.id}`} title={`Open ${product.name} in a new tab to update it`}>
          {flag.sku}
        </NewTabLink>
      ) : (
        <span title="This SKU is not on a product">{flag.sku}</span>
      )}

      {(flag.type === 'UPC_WRONG' || flag.type === 'UPC_MISSING') && (
        <span
          className={cn(
            'inline-flex min-h-[1.25rem] min-w-[6rem] items-center justify-center gap-1 rounded border px-1.5 text-[11px]',
            flag.type === 'UPC_WRONG' ? 'border-danger-200 bg-danger-50 text-danger-700' : 'border-warning-200 bg-warning-50 text-warning-800',
          )}
          title={flag.type === 'UPC_WRONG' ? 'The UPC on file, flagged as wrong' : 'No UPC on file yet'}
        >
          <span className="font-sans font-semibold">UPC</span>
          {product?.upc}
        </span>
      )}

      {flag.type === 'MAPPING_WRONG' && (
        <div className="flex flex-col items-center gap-0.5 text-[11px]">
          {mappings.length === 0 ? (
            <span className="rounded border border-danger-200 bg-danger-50 px-1.5 text-danger-700">Not mapped</span>
          ) : (
            <>
              <div className={cn('flex flex-col items-center gap-0.5', expanded && 'max-h-40 overflow-y-auto pr-1')}>
                {(expanded ? mappings : mappings.slice(0, MAPPINGS_SHOWN)).map((mapping) => (
                  <NewTabLink key={`${mapping.channel}:${mapping.marketplace}:${mapping.channelSku}`} href={mapperHref(mapping.channel, mapping.channelSku)} title="Open the SKU Mapper in a new tab to fix this mapping" className="rounded border border-warning-200 bg-warning-50 px-1.5 text-warning-800">
                    {mapping.channelSku} · {mapping.marketplace} · ×{mapping.quantity}
                  </NewTabLink>
                ))}
              </div>
              {mappings.length > MAPPINGS_SHOWN && (
                <button type="button" className="text-text-muted hover:underline" onClick={() => setExpanded((v) => !v)}>
                  {expanded ? 'Show less' : `+${mappings.length - MAPPINGS_SHOWN} more`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
