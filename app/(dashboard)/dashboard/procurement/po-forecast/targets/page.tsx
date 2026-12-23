import { Metadata } from 'next'
import { PoForecastTargetsScreen } from '@/features/procurement/po-forecast/PoForecastTargetsScreen'

export const metadata: Metadata = { title: 'PO Forecast targets | Beddora' }

export default function PoForecastTargetsPage() {
  return <PoForecastTargetsScreen />
}
