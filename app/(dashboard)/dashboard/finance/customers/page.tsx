import { Metadata } from 'next'
import { CustomerListScreen } from '@/features/finance/partners'

export const metadata: Metadata = {
  title: 'Customers | Beddora',
  description: 'Customers with their contact and payment details',
}

export default function CustomersPage() {
  return <CustomerListScreen />
}
