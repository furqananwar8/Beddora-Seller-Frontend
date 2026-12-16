import { Metadata } from 'next'
import { ScanHandoverScreen } from '@/features/shipping/scan-handover/ScanHandoverScreen'

export const metadata: Metadata = {
  title: 'Scanned Handover | Beddora',
  description: 'Group scanned Temu orders with their tracking numbers into one handover PDF',
}

export default function ScanHandoverPage() {
  return <ScanHandoverScreen />
}
