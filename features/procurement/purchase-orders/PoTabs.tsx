'use client'

import React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Tabs } from '@/design-system/tabs'

export type PoTab = 'dashboard' | 'list'

const ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'list', label: 'Purchase orders' },
]

/** The tab lives in `?tab=` so a refresh or a shared link lands on the same one; the dashboard is the default. */
export function usePoTab(): [PoTab, (tab: PoTab) => void] {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab: PoTab = params.get('tab') === 'list' ? 'list' : 'dashboard'
  return [tab, (next) => router.replace(`${pathname}?tab=${next}`, { scroll: false })]
}

export const PoTabs: React.FC = () => {
  const [tab, setTab] = usePoTab()
  return <Tabs items={ITEMS} activeTab={tab} onChange={(id) => setTab(id as PoTab)} className="mb-4" />
}
