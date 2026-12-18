import { Suspense } from 'react'
import { Metadata } from 'next'
import { Container } from '@/components/layout'
import { SkuChangeRequestsScreen } from '@/features/shipping/sku-change-requests/SkuChangeRequestsScreen'

export const metadata: Metadata = {
  title: 'SKU Change Requests | Beddora',
  description: 'Approve or reject requests to change the SKU of an order',
}

/** Shipping > SKU Change Requests. Suspense: the screen reads `?status=` and `?request=`. */
export default function SkuChangeRequestsPage() {
  return (
    <Container size="full" className="py-4 sm:py-8">
      <Suspense>
        <SkuChangeRequestsScreen />
      </Suspense>
    </Container>
  )
}
