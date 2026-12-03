'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { API_BASE_URL } from '@/services/api/baseApi'
import { readSse, streamFailure } from '@/utils/sseStream'
import type { PoDashboardData, PoDashboardParams } from './types'

/** A burst of changes (bulk approve, an import) is one refresh. */
const REFRESH_DELAY_MS = 500

const urlOf = ({ from, to, destinations, supplierIds }: PoDashboardParams) => {
  const query = new URLSearchParams({ from, to })
  if (destinations.length) query.set('destinations', destinations.join(','))
  if (supplierIds.length) query.set('supplierIds', supplierIds.join(','))
  return `${API_BASE_URL}/procurement/purchase-orders/dashboard/stream?${query}`
}

/**
 * The dashboard's sections, each as soon as the server has built it (`GET …/dashboard/stream`, Server-Sent Events).
 * A section absent from `data` is still loading (the card shows its skeleton). New params abort the stream in flight and
 * start over empty; a pushed change restarts it in place, so the old numbers stay on screen until each new one arrives.
 */
export function usePoDashboardStream(params: PoDashboardParams) {
  const [data, setData] = useState<PoDashboardData>({})
  const [error, setError] = useState<string | null>(null)
  const [reloads, setReloads] = useState(0)
  const key = JSON.stringify(params)
  const latest = useRef(params)
  latest.current = params
  const keepData = useRef(false)

  useEffect(() => {
    if (!keepData.current) setData({})
    keepData.current = false
    setError(null)
    const abort = new AbortController()
    ;(async () => {
      try {
        const response = await fetch(urlOf(latest.current), { headers: { Accept: 'text/event-stream' }, credentials: 'include', signal: abort.signal })
        if (!response.ok || !response.body) {
          setError((await streamFailure(response, 'The dashboard could not be loaded')).message)
          return
        }
        await readSse(response.body, (event, payload) => {
          if (event === 'failure') setError((payload as { message?: string }).message ?? 'The dashboard could not be loaded')
          else if (event !== 'done') setData((previous) => ({ ...previous, [event]: payload }))
        })
      } catch (cause) {
        if (!abort.signal.aborted) setError((cause as Error).message || 'The dashboard could not be loaded')
      }
    })()
    return () => abort.abort()
  }, [key, reloads])

  const timer = useRef<ReturnType<typeof setTimeout>>()
  const refresh = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      keepData.current = true
      setReloads((count) => count + 1)
    }, REFRESH_DELAY_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  // Everything that moves a number here: POs (approvals, edits, samples, batches), packing, containers, payments
  useRealtime('procurement.purchase-order', refresh)
  useRealtime('procurement.packaging-list', refresh)
  useRealtime('procurement.container', refresh)
  useRealtime('finance.payment-request', refresh)
  useRealtime('finance.payment-process', refresh)

  return { data, error, reload: () => setReloads((count) => count + 1) }
}
