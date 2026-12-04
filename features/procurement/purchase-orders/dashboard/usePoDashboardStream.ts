'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { API_BASE_URL } from '@/services/api/baseApi'
import { readSse, streamFailure } from '@/utils/sseStream'
import { ALL_SECTIONS, type PoDashboardData, type PoDashboardParams, type PoDashboardSection } from './types'

/** A burst of changes (bulk approve, an import) is one refresh. */
const REFRESH_DELAY_MS = 500

const without = (...skipped: PoDashboardSection[]) => ALL_SECTIONS.filter((section) => !skipped.includes(section))

/**
 * Which cards a live topic can move, so a change re-reads only those (the rest keep their numbers). A PO change moves
 * everything but the payment history; packing and containers move the packing and shipping cards; payments the money cards.
 */
const AFFECTED: Record<string, readonly PoDashboardSection[]> = {
  'procurement.purchase-order': without('payments-by-month'),
  'procurement.packaging-list': ['packing', 'pipeline', 'lists'],
  'procurement.container': ['packing', 'pipeline', 'etd', 'lists', 'kpis'],
  'finance.payment-request': ['kpis', 'payments-by-month', 'unpaid', 'suppliers', 'lists', 'payments-due'],
  'finance.payment-process': ['kpis', 'payments-by-month', 'unpaid', 'suppliers', 'lists', 'payments-due'],
}

const urlOf = ({ from, to, destinations, supplierIds, convert }: PoDashboardParams, sections: readonly PoDashboardSection[] | null) => {
  const query = new URLSearchParams({ from, to })
  if (destinations.length) query.set('destinations', destinations.join(','))
  if (supplierIds.length) query.set('supplierIds', supplierIds.join(','))
  if (convert) query.set('convert', convert)
  if (sections) query.set('sections', sections.join(','))
  return `${API_BASE_URL}/procurement/purchase-orders/dashboard/stream?${query}`
}

/**
 * The dashboard's sections, each as soon as the server has built it (`GET …/dashboard/stream`, Server-Sent Events).
 * A section absent from `data` is still loading (the card shows its skeleton). New params abort the stream in flight and
 * start over empty; a pushed change re-reads only the cards it can move, in place, so the old numbers stay on screen
 * until each new one arrives.
 */
export function usePoDashboardStream(params: PoDashboardParams) {
  const [data, setData] = useState<PoDashboardData>({})
  const [error, setError] = useState<string | null>(null)
  const [reloads, setReloads] = useState(0)
  const key = JSON.stringify(params)
  const latest = useRef(params)
  latest.current = params
  /** Set by a pushed refresh: the sections to re-read while the rest stay. Null = a full read from empty. */
  const partial = useRef<Set<PoDashboardSection> | null>(null)
  /** What live events collected during the debounce. */
  const queued = useRef<Set<PoDashboardSection>>(new Set())
  /** The first full read finished; until then a push re-reads everything. */
  const loaded = useRef(false)

  useEffect(() => {
    const sections = partial.current
    partial.current = null
    if (!sections) {
      loaded.current = false
      setData({})
    }
    setError(null)
    const abort = new AbortController()
    ;(async () => {
      try {
        const response = await fetch(urlOf(latest.current, sections ? [...sections] : null), { headers: { Accept: 'text/event-stream' }, credentials: 'include', signal: abort.signal })
        if (!response.ok || !response.body) {
          setError((await streamFailure(response, 'The dashboard could not be loaded')).message)
          return
        }
        await readSse(response.body, (event, payload) => {
          if (event === 'failure') setError((payload as { message?: string }).message ?? 'The dashboard could not be loaded')
          else if (event === 'done') loaded.current = loaded.current || !sections
          else setData((previous) => ({ ...previous, [event]: payload }))
        })
      } catch (cause) {
        if (!abort.signal.aborted) setError((cause as Error).message || 'The dashboard could not be loaded')
      }
    })()
    return () => abort.abort()
  }, [key, reloads])

  const timer = useRef<ReturnType<typeof setTimeout>>()
  const refresh = useCallback((topic: string) => {
    const affected = loaded.current ? (AFFECTED[topic] ?? ALL_SECTIONS) : ALL_SECTIONS
    affected.forEach((section) => queued.current.add(section))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      partial.current = new Set(queued.current)
      queued.current = new Set()
      setReloads((count) => count + 1)
    }, REFRESH_DELAY_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  useRealtime('procurement.purchase-order', () => refresh('procurement.purchase-order'))
  useRealtime('procurement.packaging-list', () => refresh('procurement.packaging-list'))
  useRealtime('procurement.container', () => refresh('procurement.container'))
  useRealtime('finance.payment-request', () => refresh('finance.payment-request'))
  useRealtime('finance.payment-process', () => refresh('finance.payment-process'))

  return { data, error, reload: () => setReloads((count) => count + 1) }
}
