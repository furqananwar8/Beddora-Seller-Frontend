'use client'

import React from 'react'
import { Spinner } from '@/design-system/loaders'
import { useGetPoForecastQuery } from '@/services/api/poForecast.api'
import { PoForecastView } from './PoForecastView'

/** One PO's forecast, or why there is none. Shared by the forecast screen and the PO page's modal. */
export const PoForecastPanel: React.FC<{ poId: number }> = ({ poId }) => {
  const { data, isLoading, isError } = useGetPoForecastQuery(poId)
  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (isError || !data) return <p className="py-8 text-center text-sm text-danger-600">The forecast could not be loaded.</p>
  if (!data.covered) return <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">{data.reason}.</p>
  if (!data.ready) {
    return (
      <div className="rounded-lg border border-secondary-200 bg-secondary-50 p-4 text-secondary-700">
        <p className="font-semibold">Cannot forecast</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {data.issues.map((issue) => <li key={issue.text}>{issue.text}</li>)}
        </ul>
      </div>
    )
  }
  return <PoForecastView forecast={data} />
}
