import { Metadata } from 'next'
import { ReconciliationScreen } from '@/features/inventory/reconciliation/ReconciliationScreen'

export const metadata: Metadata = {
  title: 'Inventory Reconciliation | Beddora',
  description: 'Sold units against warehouse scans, refunds and returns, per channel SKU',
}

export default function InventoryReconciliationPage() {
  return <ReconciliationScreen />
}
