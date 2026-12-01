import { Suspense } from 'react'
import { Metadata } from 'next'
import { Container } from '@/components/layout'
import { FeeAlertsPage } from '@/features/alerts/fees/FeeAlertsPage'

export const metadata: Metadata = {
  title: 'Fee alerts | Beddora',
  description: 'Amazon FBA fulfillment, referral and storage fee increases per SKU',
}

/** Alerts › Fees. Suspense: the screen reads `?tab=` and the list's filters from the address. */
export default function FeeAlertsRoute() {
  return (
    <Container size="full" className="py-4 sm:py-8">
      <Suspense>
        <FeeAlertsPage />
      </Suspense>
    </Container>
  )
}
