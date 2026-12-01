import { Metadata } from 'next'
import { DispatchFormScreen } from '@/features/shipping/stock-dispatch'

export const metadata: Metadata = {
  title: 'Dispatch | Beddora',
  description: 'View or edit a dispatch order',
}

export default function DispatchPage({ params }: { params: { id: string } }) {
  return <DispatchFormScreen dispatchId={Number(params.id)} />
}
