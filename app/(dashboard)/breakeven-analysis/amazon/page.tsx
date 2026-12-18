'use client'

import { Suspense } from 'react'
import { AmazonPricingScreen } from '@/features/breakeven/amazon/AmazonPricingScreen'

export default function BreakevenAmazonPage() {
  // the screen reads the URL (?country, ?sku) to open on a SKU's row
  return (
    <Suspense>
      <AmazonPricingScreen />
    </Suspense>
  )
}
