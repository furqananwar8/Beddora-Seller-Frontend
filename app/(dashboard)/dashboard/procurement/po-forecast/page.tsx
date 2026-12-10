import { Suspense } from 'react'
import { Metadata } from 'next'
import { PoForecastScreen } from '@/features/procurement/po-forecast/PoForecastScreen'

export const metadata: Metadata = {
  title: 'PO Forecast | Beddora',
  description: 'What a purchase order costs, what it earns and when the money comes back',
}

export default function PoForecastPage() {
  // The screen reads ?poId= from the URL
  return (
    <Suspense>
      <PoForecastScreen />
    </Suspense>
  )
}
