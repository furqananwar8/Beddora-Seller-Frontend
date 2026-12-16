'use client'

import React, { useState } from 'react'
import { Container } from '@/components/layout'
import { Tabs } from '@/design-system/tabs'
import { HandoverGroupsTab } from './HandoverGroupsTab'
import { ReadyOrdersTab } from './ReadyOrdersTab'

const TABS = [
  { id: 'ready', label: 'Ready to group' },
  { id: 'groups', label: 'Groups' },
]

/** Scanned Temu orders: scan their trackings together and hand them over as one group with one PDF. */
export const ScanHandoverScreen: React.FC = () => {
  const [tab, setTab] = useState('ready')
  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Scanned handover</h1>
        <p className="text-sm text-text-muted">Temu orders scanned out, ready to hand to the courier</p>
      </div>
      <Tabs items={TABS} activeTab={tab} onChange={setTab} className="mb-4" />
      {tab === 'ready' ? <ReadyOrdersTab /> : <HandoverGroupsTab />}
    </Container>
  )
}
