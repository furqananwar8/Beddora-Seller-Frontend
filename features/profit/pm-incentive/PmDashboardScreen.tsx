'use client'

import React from 'react'
import { useAppAbility } from '@/hooks/useAppAbility'
import { Container } from '@/components/layout'
import { PmDashboardView } from './dashboard/PmDashboardView'
import { pmViewSubject } from './pmViews'

/** Profit > PM Dashboard: every product manager's month at a glance. */
export const PmDashboardScreen: React.FC = () => {
  const allowed = useAppAbility().can('read', pmViewSubject('dashboard'))
  return (
    <Container size="full" className="py-4 sm:py-8">
      {allowed ? <PmDashboardView /> : <p className="text-sm text-text-muted">You don&apos;t have access to PM Dashboard. Ask your admin to grant access.</p>}
    </Container>
  )
}
