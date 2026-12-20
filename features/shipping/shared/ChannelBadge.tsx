import React from 'react'
import { cn } from '@/utils/cn'
import type { ChannelId, PlatformId } from '../types'

/** Logos live in /public/channels, so they are static files served with the app: no outside requests per row. */
const LOGO: Partial<Record<PlatformId, { src: string; label: string }>> = {
  walmart: { src: '/channels/walmart.svg', label: 'Walmart' },
  amazon: { src: '/channels/amazon.svg', label: 'Amazon' },
  temu: { src: '/channels/temu.svg', label: 'Temu' },
  shopify: { src: '/channels/shopify.svg', label: 'Shopify' },
  wayfair: { src: '/channels/wayfair.svg', label: 'Wayfair' },
  bestbuy: { src: '/channels/bestbuy.svg', label: 'Best Buy' },
  walmart_retail: { src: '/channels/walmart.svg', label: 'Walmart Retail' },
  faire: { src: '/channels/faire.svg', label: 'Faire' },
  shein: { src: '/channels/shein.svg', label: 'Shein' },
  tiktok: { src: '/channels/tiktok.svg', label: 'TikTok' },
}

/** Initials for a shipment with no logo: no platform picked ('manual'), or a platform without one (Faire...). */
const INITIALS: Record<'manual', string> = { manual: 'MN' }

/** A sales channel's logo; platforms without one keep the initials badge. */
export const ChannelBadge: React.FC<{ channel: PlatformId | 'manual'; className?: string }> = ({ channel, className }) =>
  channel in LOGO ? (
    <span className="relative inline-flex shrink-0" title={LOGO[channel as PlatformId]!.label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO[channel as PlatformId]!.src} alt="" aria-hidden width={24} height={24} className={cn('h-6 w-6 shrink-0', className)} />
      {/* Walmart Retail shares Walmart's logo: the corner mark tells the two apart */}
      {channel === 'walmart_retail' && <span aria-hidden className="absolute -bottom-1 -right-1.5 rounded bg-secondary-800 px-0.5 text-[8px] font-bold leading-3 text-text-inverse">RT</span>}
    </span>
  ) : (
    <span aria-hidden className={cn('inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary-200 text-[10px] font-bold text-secondary-700', className)}>
      {INITIALS[channel as keyof typeof INITIALS]}
    </span>
  )
