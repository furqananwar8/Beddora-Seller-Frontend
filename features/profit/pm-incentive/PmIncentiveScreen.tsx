'use client'

import React, { useState } from 'react'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Container } from '@/components/layout'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { PmManagersView } from './managers/PmManagersView'
import { PmIncentiveView } from './PmIncentiveView'
import { PM_VIEWS, pmViewSubject, type PmView } from './pmViews'

/** Profit > PM Incentive: switches between the incentive calculation and the product managers' upkeep. */
export const PmIncentiveScreen: React.FC = () => {
  const ability = useAppAbility()
  const allowed = PM_VIEWS.filter(({ value }) => ability.can('read', pmViewSubject(value)))
  const [chosen, setChosen] = useState<PmView>('incentive')
  const view = allowed.some(({ value }) => value === chosen) ? chosen : allowed[0]?.value

  return (
    <Container size="full" className="py-4 sm:py-8">
      {allowed.length > 1 && <SegmentedToggle<PmView> ariaLabel="PM screen" className="mb-4" options={allowed} value={view!} onChange={setChosen} />}
      {view === 'incentive' ? <PmIncentiveView /> : view === 'managers' ? <PmManagersView /> : <p className="text-sm text-text-muted">You don&apos;t have access to any PM Incentive tab. Ask your admin to grant access.</p>}
    </Container>
  )
}
