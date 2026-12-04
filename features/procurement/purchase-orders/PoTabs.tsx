'use client'

import React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Tabs } from '@/design-system/tabs'
import { useAppAbility } from '@/hooks/useAppAbility'

export type PoTab = 'dashboard' | 'list'

const ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'list', label: 'Purchase orders' },
]

/** The tab lives in `?tab=` so a refresh or a shared link lands on the same one; the dashboard is the default for whoever may see it. */
export function usePoTab(): [PoTab, (tab: PoTab) => void] {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const canDashboard = useAppAbility().can('read', 'procurement:purchase-orders.dashboard')
  const tab: PoTab = canDashboard && params.get('tab') !== 'list' ? 'dashboard' : 'list'
  return [tab, (next) => router.replace(`${pathname}?tab=${next}`, { scroll: false })]
}

export const PoTabs: React.FC = () => {
  const [tab, setTab] = usePoTab()
  // Without the dashboard permission the list is the only tab, so there is nothing to switch between
  if (!useAppAbility().can('read', 'procurement:purchase-orders.dashboard')) return null
  return <Tabs items={ITEMS} activeTab={tab} onChange={(id) => setTab(id as PoTab)} className="mb-4" />
}
