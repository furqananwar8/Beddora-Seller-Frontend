'use client'

import React from 'react'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Container } from '@/components/layout'
import { PmIncentiveView } from './PmIncentiveView'
import { pmViewSubject } from './pmViews'

/** Profit > PM Incentive: the incentive calculation (the product managers have their own screen, Profit > PM Managers). */
export const PmIncentiveScreen: React.FC = () => {
  const allowed = useAppAbility().can('read', pmViewSubject('incentive'))
  return (
    <Container size="full" className="py-4 sm:py-8">
      {allowed ? <PmIncentiveView /> : <p className="text-sm text-text-muted">You don&apos;t have access to PM Incentive. Ask your admin to grant access.</p>}
    </Container>
  )
}
