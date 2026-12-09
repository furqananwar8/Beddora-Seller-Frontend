import { Metadata } from 'next'
import { Container } from '@/components/layout'
import { ManualOrdersScreen } from '@/features/shipping/manual-orders/ManualOrdersScreen'

export const metadata: Metadata = {
  title: 'Import orders | Beddora',
  description: 'Import channel orders from PDF packing slips and bind their SKUs',
}

/** Shipping › Custom Orders › Import: upload order documents, map their SKUs, review, then create the orders. */
export default function ImportCustomOrdersPage() {
  return (
    <Container size="full" className="py-4 sm:py-8">
      <ManualOrdersScreen />
    </Container>
  )
}
