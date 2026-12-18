'use client'

import React, { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { fieldClass } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useGetPoForecastOverviewQuery, useGetPoForecastQuery } from '@/services/api/poForecast.api'
import { PoStatusBadge } from '../shared/poMeta'
import type { PoStatus } from '@/services/api/procurement.api'
import { LaunchPlanModal } from './LaunchPlanModal'
import { PoForecastSettingsForm } from './PoForecastSettingsForm'
import { PoForecastView } from './PoForecastView'

const BASE = '/dashboard/procurement/po-forecast'

const OnePo: React.FC<{ poId: number }> = ({ poId }) => {
  const { data, isLoading, isError } = useGetPoForecastQuery(poId)
  const [planFor, setPlanFor] = useState<number | null>(null)
  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (isError || !data) return <p className="py-8 text-center text-sm text-danger-600">The forecast could not be loaded.</p>
  if (!data.covered) return <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">{data.reason}.</p>
  if (!data.ready) {
    return (
      <div className="rounded-lg border border-secondary-200 bg-secondary-50 p-4 text-secondary-700">
        <p className="font-semibold">Cannot forecast</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {data.issues.map((issue) => (
            <li key={issue.text}>
              {issue.text}
              {issue.productId !== undefined && <Button className="ml-3" size="sm" variant="outline" onClick={() => setPlanFor(issue.productId!)}>Add launch plan</Button>}
            </li>
          ))}
        </ul>
        <LaunchPlanModal productId={planFor} onClose={() => setPlanFor(null)} />
      </div>
    )
  }
  return (
    <>
      <PoForecastView forecast={data} onEditPlan={setPlanFor} />
      <LaunchPlanModal productId={planFor} onClose={() => setPlanFor(null)} />
    </>
  )
}

export const PoForecastScreen: React.FC = () => {
  const router = useRouter()
  const params = useSearchParams()
  const [targets, setTargets] = useState(false)
  const { data: overview, isLoading } = useGetPoForecastOverviewQuery()
  const pos = overview?.pos ?? []
  const poId = Number(params.get('poId')) || pos[0]?.poId || null
  const current = pos.find((p) => p.poId === poId)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">PO Forecast</h1>
          <p className="text-sm text-text-muted">If we approve this purchase order, what does it cost, what will it earn, and when does the money come back?</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTargets((v) => !v)}>{targets ? '← Back to forecast' : 'Targets'}</Button>
      </div>

      {targets ? (
        <PoForecastSettingsForm />
      ) : isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
        <div className="space-y-4">
          <section className="rounded-lg border border-border bg-surface p-4">
            <select aria-label="Purchase order" className={fieldClass()} value={poId ?? ''} onChange={(e) => router.replace(`${BASE}?poId=${e.target.value}`)}>
              {pos.length === 0 && <option value="">No open Ecommerce purchase orders</option>}
              {pos.map((p) => <option key={p.poId} value={p.poId}>{p.poNo} · {p.supplier}</option>)}
            </select>
          </section>
          {poId && (
            <section className="rounded-lg border border-border bg-surface p-4">
              <h2 className="mb-3 flex flex-wrap items-center gap-2 text-base font-semibold text-text-primary">
                {current?.poNo} · {current?.supplier}
                {current && <PoStatusBadge status={current.status as PoStatus} />}
              </h2>
              <OnePo poId={poId} />
            </section>
          )}
        </div>
      )}
    </Container>
  )
}
