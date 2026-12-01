'use client'

import React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Tabs } from '@/design-system/tabs'
import { ChangesTab } from './ChangesTab'
import { DashboardTab } from './DashboardTab'

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'changes', label: 'Fee changes' },
]

/** Alerts › Fees: the Dashboard and the Fee changes list. The tab is in the address (`?tab=`), so links, refresh and Back land where they were. */
export const FeeAlertsPage: React.FC = () => {
  const router = useRouter()
  const pathname = usePathname()
  const tab = useSearchParams().get('tab') === 'changes' ? 'changes' : 'dashboard'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Fee alerts</h1>
        <p className="text-sm text-text-muted">Amazon FBA fulfillment, referral and storage fee increases per SKU</p>
      </div>
      <Tabs items={TABS} activeTab={tab} onChange={(id) => router.replace(`${pathname}?tab=${id}`, { scroll: false })} />
      {tab === 'changes' ? <ChangesTab /> : <DashboardTab />}
    </div>
  )
}
