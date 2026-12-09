'use client'

import React from 'react'
import type { ProductPlatform } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { PLATFORM_META, PLATFORMS } from '../shared/platformMeta'

interface PlatformRadioProps {
  id: string
  /** Empty = none picked (an optional brand). */
  value: ProductPlatform | ''
  onChange: (value: ProductPlatform) => void
  disabled?: boolean
}

/** Ecommerce (Beddora, blue), Retail (Northern Linen, red) or Construction (amber): one radio button each, the chosen one filled with its colour. */
export const PlatformRadio: React.FC<PlatformRadioProps> = ({ id, value, onChange, disabled }) => (
  <div role="radiogroup" aria-label="Brand" className="grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-3">
    {PLATFORMS.map((platform) => {
      const meta = PLATFORM_META[platform]
      const checked = value === platform
      return (
        <label
          key={platform}
          className={cn(
            'flex min-w-0 cursor-pointer flex-col break-words rounded-lg border px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-primary-200',
            checked ? meta.solid : 'border-border bg-surface text-text-primary hover:bg-secondary-50',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          <input id={platform === PLATFORMS[0] ? id : `${id}-${platform.toLowerCase()}`} type="radio" name={id} value={platform} checked={checked} disabled={disabled} onChange={() => onChange(platform)} className="sr-only" />
          <span className="font-medium">{meta.label}</span>
          <span className={cn('text-xs', checked ? 'text-white/85' : 'text-text-muted')}>{meta.brand}</span>
        </label>
      )
    })}
  </div>
)
