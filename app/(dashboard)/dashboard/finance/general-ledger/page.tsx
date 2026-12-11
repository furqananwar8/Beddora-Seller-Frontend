import { Metadata } from 'next'
import { GeneralLedgerScreen } from '@/features/finance/general-ledger'

export const metadata: Metadata = {
  title: 'General Ledger | Beddora',
  description: 'Purchases and payments per supplier',
}

export default function GeneralLedgerPage() {
  return <GeneralLedgerScreen />
}
