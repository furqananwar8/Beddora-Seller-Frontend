import { Metadata } from 'next'
import { CustomerFormScreen } from '@/features/finance/partners'

export const metadata: Metadata = {
  title: 'New customer | Beddora',
  description: 'Create a customer profile',
}

export default function NewCustomerPage() {
  return <CustomerFormScreen mode="create" />
}
