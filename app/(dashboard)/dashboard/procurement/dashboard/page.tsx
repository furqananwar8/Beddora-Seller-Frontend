import { Metadata } from 'next'
import { PoDashboard } from '@/features/procurement/purchase-orders/dashboard/PoDashboard'

export const metadata: Metadata = {
  title: 'Procurement Dashboard | Beddora',
  description: 'Purchase order approvals, payments and packing at a glance',
}

export default function ProcurementDashboardPage() {
  return <PoDashboard />
}
