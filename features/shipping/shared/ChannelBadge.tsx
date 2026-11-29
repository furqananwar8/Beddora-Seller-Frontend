import React from 'react'
import { cn } from '@/utils/cn'
import type { ChannelId } from '../types'

/** Logos live in /public/channels, so they are static files served with the app: no outside requests per row. */
const LOGO: Record<ChannelId, { src: string; label: string }> = {
  walmart: { src: '/channels/walmart.svg', label: 'Walmart' },
  amazon: { src: '/channels/amazon.svg', label: 'Amazon' },
  temu: { src: '/channels/temu.svg', label: 'Temu' },
}

/** A sales channel's logo; a shipment with no platform picked ('manual') keeps the initials badge. */
export const ChannelBadge: React.FC<{ channel: ChannelId | 'manual'; className?: string }> = ({ channel, className }) =>
  channel === 'manual' ? (
    <span aria-hidden className={cn('inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary-200 text-[10px] font-bold text-secondary-700', className)}>
      MN
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={LOGO[channel].src} alt="" aria-hidden width={24} height={24} className={cn('h-6 w-6 shrink-0', className)} />
  )
