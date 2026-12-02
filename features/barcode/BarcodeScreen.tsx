'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Tabs } from '@/design-system/tabs/Tabs'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useGetScanFlagCountsQuery } from '@/services/api/scanFlags.api'
import { ScanFlagsTab } from './flags/ScanFlagsTab'
import { SessionsListing } from './session/SessionsListing'

export function BarcodeScreen() {
  const params = useSearchParams()
  const ability = useAppAbility()
  const canSeeFlags = ability.can('read', 'barcode:scan-flags') || ability.can('read', 'barcode:scan-flags.resolve')
  const [tab, setTab] = useState<'sessions' | 'flags'>(params.get('tab') === 'flags' ? 'flags' : 'sessions')
  const { data: counts } = useGetScanFlagCountsQuery(undefined, { skip: !canSeeFlags, pollingInterval: 30_000 })
  const showFlags = canSeeFlags && tab === 'flags'

  return (
    <div className="space-y-5 px-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Scanning Sessions</h1>
        <p className="text-sm text-text-muted">Every scanning session started from Shipments, Shipping orders or Inbound receiving. Scanning itself happens in each screen&apos;s Scan items modal. Returns whose product matches nothing by UPC are entered under Manual Returns.</p>
      </div>
      {canSeeFlags && (
        <Tabs
          items={[
            { id: 'sessions', label: 'Sessions' },
            { id: 'flags', label: counts && counts.open > 0 ? `Scan flags (${counts.open} open)` : 'Scan flags' },
          ]}
          activeTab={showFlags ? 'flags' : 'sessions'}
          onChange={(id) => setTab(id as 'sessions' | 'flags')}
        />
      )}
      {showFlags ? <ScanFlagsTab /> : <SessionsListing />}
    </div>
  )
}
