'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { fieldClass } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useGetPoForecastOverviewQuery, useGetPoForecastQuery } from '@/services/api/poForecast.api'
import { LaunchPlanModal } from './LaunchPlanModal'
import { PoForecastOverview } from './PoForecastOverview'
import { PoForecastSettingsForm } from './PoForecastSettingsForm'
import { PoForecastView } from './PoForecastView'
import { VerdictBadge } from './poForecastMeta'

type Mode = 'one' | 'all' | 'settings'
const BASE = '/dashboard/procurement/po-forecast'
const PO_LIST = '/dashboard/procurement/purchase-orders'

const OnePo: React.FC<{ poId: number }> = ({ poId }) => {
  const { data, isLoading, isError } = useGetPoForecastQuery(poId)
  const [planFor, setPlanFor] = useState<number | null>(null)
  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (isError || !data) return <p className="py-8 text-center text-sm text-danger-600">The forecast could not be loaded.</p>
  if (!data.covered) return <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">{data.reason}.</p>
  if (!data.ready) {
    return (
      <div className="rounded-lg border border-warning-200 bg-warning-50 p-4">
        <p className="font-semibold text-warning-700">{data.poNo} cannot be forecast yet</p>
        <ul className="mt-2 space-y-1 text-sm text-warning-700">
          {data.issues.map((issue) => (
            <li key={issue.text} className="flex items-center gap-3">
              <span>• {issue.text}</span>
              {issue.productId !== undefined && <Button size="sm" variant="outline" onClick={() => setPlanFor(issue.productId!)}>Add launch plan</Button>}
            </li>
          ))}
        </ul>
        <LaunchPlanModal productId={planFor} onClose={() => setPlanFor(null)} />
      </div>
    )
  }
  const newSkus = data.lines.filter((l) => l.isNew)
  return (
    <>
      {newSkus.length > 0 && (
        <p className="mb-3 text-sm text-text-muted">
          New SKU sales come from a launch plan:{' '}
          {newSkus.map((l) => (
            <button key={l.sku} type="button" className="mr-2 text-primary-600 hover:underline" onClick={() => setPlanFor(l.sku)}>Edit {l.code}</button>
          ))}
        </p>
      )}
      <PoForecastView forecast={data} />
      <LaunchPlanModal productId={planFor} onClose={() => setPlanFor(null)} />
    </>
  )
}

export const PoForecastScreen: React.FC = () => {
  const router = useRouter()
  const params = useSearchParams()
  const poId = Number(params.get('poId')) || null
  const [mode, setMode] = useState<Mode>(poId ? 'one' : 'all')
  const { data: overview } = useGetPoForecastOverviewQuery()
  const current = overview?.pos.find((p) => p.poId === poId)

  const open = (id: number) => {
    router.replace(`${BASE}?poId=${id}`)
    setMode('one')
  }

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">PO Forecast</h1>
          <p className="text-sm text-text-muted">If we approve this purchase order, what does it cost, what will it earn, and when does the money come back?</p>
        </div>
        <SegmentedToggle<Mode> ariaLabel="Forecast view" value={mode} onChange={setMode} options={[{ value: 'one', label: 'One PO' }, { value: 'all', label: 'All open POs' }, { value: 'settings', label: 'Settings' }]} />
      </div>

      {mode === 'one' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {poId && <Link href={`${PO_LIST}/${poId}`} className="text-sm text-primary-600 hover:underline">← Back to {current?.poNo ?? 'the PO'}</Link>}
            <select aria-label="Purchase order" className={`${fieldClass()} w-auto min-w-64`} value={poId ?? ''} onChange={(e) => e.target.value && open(Number(e.target.value))}>
              <option value="">Pick a purchase order…</option>
              {overview?.pos.map((p) => <option key={p.poId} value={p.poId}>{p.poNo} · {p.supplier}</option>)}
            </select>
            {current?.ready && <VerdictBadge level={current.level} />}
          </div>
          {poId ? <OnePo poId={poId} /> : <p className="py-8 text-center text-sm text-text-muted">Pick a purchase order to see its forecast.</p>}
        </div>
      )}
      {mode === 'all' && <PoForecastOverview onOpen={open} />}
      {mode === 'settings' && <PoForecastSettingsForm />}
    </Container>
  )
}
