import { Metadata } from 'next'
import { CustomerFormScreen } from '@/features/finance/partners'

export const metadata: Metadata = {
  title: 'Customer | Beddora',
  description: 'Edit a customer profile',
}

export default function EditCustomerPage({ params }: { params: { id: string } }) {
  return <CustomerFormScreen mode="edit" customerId={Number(params.id)} />
}
