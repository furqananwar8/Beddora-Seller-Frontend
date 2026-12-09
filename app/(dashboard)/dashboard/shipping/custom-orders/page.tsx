import { Metadata } from 'next'
import { Container } from '@/components/layout'
import { CustomOrdersListScreen } from '@/features/shipping/manual-orders/CustomOrdersListScreen'

export const metadata: Metadata = {
  title: 'Custom Orders | Beddora',
  description: 'Orders created from uploaded packing slips, with the option to undo an import',
}

/** Shipping › Custom Orders: the history of imports. */
export default function CustomOrdersPage() {
  return (
    <Container size="full" className="py-4 sm:py-8">
      <CustomOrdersListScreen />
    </Container>
  )
}
