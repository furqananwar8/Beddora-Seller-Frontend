import { Metadata } from 'next'
import { DispatchFormScreen } from '@/features/shipping/stock-dispatch'

export const metadata: Metadata = {
  title: 'New dispatch | Beddora',
  description: 'Create a dispatch order',
}

export default function NewDispatchPage() {
  return <DispatchFormScreen />
}
