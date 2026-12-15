import React from 'react'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { channelSkuHref, warehouseSkuHref } from '@/utils/skuLinks'
import { cn } from '@/utils/cn'

interface SkuLinkProps {
  sku: string
  /** Where it opens: an internal SKU in Warehouse Inventory (default) or a channel SKU in Channel Inventory. */
  kind?: 'warehouse' | 'channel'
  /** Narrows Channel Inventory to one channel (amazon, walmart, temu, tiktok). */
  channel?: string
  className?: string
  copy?: boolean
}

/** A SKU as a link that opens its inventory page in a new tab, with a copy icon: the one way every screen shows a SKU. */
export const SkuLink: React.FC<SkuLinkProps> = ({ sku, kind = 'warehouse', channel, className, copy = true }) => (
  <NewTabLink
    href={kind === 'channel' ? channelSkuHref(sku, channel) : warehouseSkuHref(sku)}
    title={kind === 'channel' ? 'Open this SKU in Channel Inventory in a new tab' : 'Open this SKU in Warehouse Inventory in a new tab'}
    copy={copy}
    copyLabel="SKU"
    className={cn('font-mono', className)}
  >
    {sku}
  </NewTabLink>
)
