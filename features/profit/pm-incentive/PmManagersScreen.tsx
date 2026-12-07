'use client'

import React from 'react'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Container } from '@/components/layout'
import { PmManagersView } from './managers/PmManagersView'
import { pmViewSubject } from './pmViews'

/** Profit > PM Managers: the product managers' upkeep, its own screen under Profit. */
export const PmManagersScreen: React.FC = () => {
  const allowed = useAppAbility().can('read', pmViewSubject('managers'))
  return (
    <Container size="full" className="py-4 sm:py-8">
      {allowed ? <PmManagersView /> : <p className="text-sm text-text-muted">You don&apos;t have access to PM Managers. Ask your admin to grant access.</p>}
    </Container>
  )
}
