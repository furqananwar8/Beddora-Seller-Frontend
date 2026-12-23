'use client'

import React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Container } from '@/components/layout'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { Spinner } from '@/design-system/loaders'
import { useGetPoForecastOverviewQuery, type ForecastOverviewRow } from '@/services/api/poForecast.api'
import { PO_STATUS_META, PoStatusBadge } from '../shared/poMeta'
import type { PoStatus } from '@/services/api/procurement.api'
import { PoForecastPanel } from './PoForecastPanel'

const BASE = '/dashboard/procurement/po-forecast'

const optionLabel = (p: ForecastOverviewRow) => `${p.poNo} · ${p.supplier} · ${PO_STATUS_META[p.status as PoStatus].label}`

export const PoForecastScreen: React.FC = () => {
  const router = useRouter()
  const params = useSearchParams()
  const { data: overview, isLoading } = useGetPoForecastOverviewQuery()
  const pos = overview?.pos ?? []
  const poId = Number(params.get('poId')) || pos[0]?.poId || null
  const current = pos.find((p) => p.poId === poId)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <h1 className="mb-4 text-xl font-bold text-text-primary sm:text-2xl">PO Forecast</h1>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
      <div className="space-y-4">
        <section className="rounded-lg border border-border bg-surface p-4">
          <SearchableSelect<ForecastOverviewRow>
            ariaLabel="Purchase order"
            value={current ?? null}
            onChange={(p) => router.replace(`${BASE}?poId=${p.poId}`)}
            options={pos}
            getKey={(p) => p.poId}
            getLabel={optionLabel}
            placeholder={pos.length ? 'Select a purchase order' : 'No open Ecommerce purchase orders'}
            searchPlaceholder="Search PO or supplier..."
          />
        </section>
        {poId && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-3 flex flex-wrap items-center gap-2 text-base font-semibold text-text-primary">
              {current?.poNo} · {current?.supplier}
              {current && <PoStatusBadge status={current.status as PoStatus} />}
            </h2>
            <PoForecastPanel poId={poId} />
          </section>
        )}
      </div>
      )}
    </Container>
  )
}
