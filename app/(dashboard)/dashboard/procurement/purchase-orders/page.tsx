import { Metadata } from 'next'
import { PoListScreen } from '@/features/procurement/purchase-orders/PoListScreen'

export const metadata: Metadata = {
  title: 'Purchase Orders | Beddora',
  description: 'Purchase orders, approvals and ETD tracking',
}

export default function PurchaseOrdersPage() {
  return <PoListScreen />
}
