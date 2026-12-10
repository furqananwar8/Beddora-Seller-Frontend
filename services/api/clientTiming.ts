import type { FetchArgs } from '@reduxjs/toolkit/query'

/**
 * Times every API call from the person's side (whole wait, including the road to the server) and reports it in small
 * batches, so System > Jobs & Redis > Performance can show the wait as people feel it. The server's own share comes
 * from the `Server-Timing` header. Reporting never throws and never blocks a call.
 */
const FLUSH_MS = 30_000
const MAX_BUFFER = 200
const BATCH = 100

interface Timing {
  method: string
  route: string
  totalMs: number
  serverMs: number | null
}

let buffer: Timing[] = []
let started = false
let endpoint = ''

/** `/products/123/stock?x=1` → `/products/:id/stock`, so one screen is one row, not one per record. */
const foldRoute = (url: string): string => url.split('?')[0].replace(/\/(\d+|[0-9a-f]{8}-[0-9a-f-]{27,})(?=\/|$)/gi, '/:id')

const serverMsOf = (response: Response | undefined): number | null => {
  const dur = response?.headers.get('server-timing')?.match(/app;dur=([\d.]+)/)?.[1]
  return dur === undefined ? null : Number(dur)
}

function flush(): void {
  if (buffer.length === 0 || !endpoint) return
  const timings = buffer.slice(0, BATCH)
  buffer = buffer.slice(BATCH)
  fetch(endpoint, { method: 'POST', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ timings }) }).catch(() => undefined)
}

function start(): void {
  if (started || typeof window === 'undefined') return
  started = true
  setInterval(flush, FLUSH_MS)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
}

export function reportTiming(baseUrl: string, args: string | FetchArgs, totalMs: number, response: Response | undefined): void {
  const url = typeof args === 'string' ? args : args.url
  // The monitor's own polling and this report would otherwise measure themselves
  if (typeof window === 'undefined' || url.includes('/system/monitor')) return
  endpoint = `${baseUrl}/system/monitor/client-timings`
  start()
  if (buffer.length >= MAX_BUFFER) buffer.shift()
  buffer.push({ method: (typeof args === 'string' ? 'GET' : args.method ?? 'GET').toUpperCase(), route: foldRoute(url), totalMs: Math.round(totalMs), serverMs: serverMsOf(response) })
}
