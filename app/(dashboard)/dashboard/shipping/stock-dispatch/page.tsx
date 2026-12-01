import { Metadata } from 'next'
import { StockDispatchScreen } from '@/features/shipping/stock-dispatch'

export const metadata: Metadata = {
  title: 'Stock Dispatch | Beddora',
  description: 'Stock leaving our warehouses for customers and group companies',
}

export default function StockDispatchPage() {
  return <StockDispatchScreen />
}
