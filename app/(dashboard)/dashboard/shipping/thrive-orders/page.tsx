import { Metadata } from 'next'
import { PageHeader } from '@/components/layout'
import { ThriveOrdersScreen } from '@/features/shipping/thrive-orders/ThriveOrdersScreen'

export const metadata: Metadata = {
  title: 'Thrive Orders | Beddora',
  description: 'Orders shipped by the Thrive 3PL',
}

/** Thrive Orders: what the 3PL shipped for us, with its SKUs and whether each is mapped. */
export default function ThriveOrdersPage() {
  return (
    <div className="space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader title="Thrive Orders" description="Orders shipped by the Thrive 3PL, with their SKUs" />
      <ThriveOrdersScreen />
    </div>
  )
}
