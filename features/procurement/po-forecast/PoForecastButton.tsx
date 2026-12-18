'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/design-system/buttons'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useGetPoForecastQuery } from '@/services/api/poForecast.api'
import { VerdictBadge } from './poForecastMeta'

/** In a saved PO's header: opens the PO Forecast page, which says why when the PO is outside its scope. Hidden without the right to see costs and profit. */
export const PoForecastButton: React.FC<{ purchaseOrderId: number }> = ({ purchaseOrderId }) => {
  const router = useRouter()
  const allowed = useAppAbility().can('read', 'procurement:po-forecast')
  const { data } = useGetPoForecastQuery(purchaseOrderId, { skip: !allowed })
  if (!allowed) return null
  return (
    <Button type="button" size="sm" onClick={() => router.push(`/dashboard/procurement/po-forecast?poId=${purchaseOrderId}`)}>
      PO Forecast
      {data?.covered && data.ready && <VerdictBadge level={data.verdict.level} short />}
    </Button>
  )
}
