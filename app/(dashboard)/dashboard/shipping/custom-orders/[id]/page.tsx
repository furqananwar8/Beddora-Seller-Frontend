import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Container } from '@/components/layout'
import { CustomOrderDetailScreen } from '@/features/shipping/manual-orders/CustomOrderDetailScreen'

export const metadata: Metadata = { title: 'Custom Orders import | Beddora' }

export default function CustomOrderDetailPage({ params }: { params: { id: string } }) {
  const id = Number(params.id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  return (
    <Container size="full" className="py-4 sm:py-8">
      <CustomOrderDetailScreen id={id} />
    </Container>
  )
}
