'use client'

import { useEffect, useState } from 'react'
import { API_BASE_URL } from '@/services/api/baseApi'

const EVERY_MS = 5000
const KEEP = 60

/** One reading of the path browser → VPS, split the way the browser reports it. All in ms. */
export interface NetworkReading {
  at: number
  /** Whole round trip, from the click of "send" to the last byte back. */
  total: number
  dns: number
  /** Opening the connection, TLS included; 0 when an open connection is reused. */
  connect: number
  /** Request sent until the first byte came back: the way there, the server's own work, and the way back. */
  wait: number
  download: number
  /** How late the server's event loop was at that moment: above ~100 ms the server itself is the slow part. */
  serverLag: number
  failed?: boolean
}

const span = (end: number, start: number) => Math.max(0, Math.round(end - start))

async function probe(): Promise<NetworkReading> {
  const url = `${API_BASE_URL}/system/monitor/ping?_=${Date.now()}`
  const started = performance.now()
  try {
    const response = await fetch(url, { credentials: 'include', cache: 'no-store' })
    const body = (await response.json()) as { data?: { lagP99Ms?: number } }
    const total = span(performance.now(), started)
    // The resource entry is written a moment after the body is read, so look for it by name.
    const entry = performance.getEntriesByName(new URL(url, location.href).href).pop() as PerformanceResourceTiming | undefined
    return {
      at: Date.now(),
      total,
      dns: entry ? span(entry.domainLookupEnd, entry.domainLookupStart) : 0,
      connect: entry ? span(entry.connectEnd, entry.connectStart) : 0,
      wait: entry ? span(entry.responseStart, entry.requestStart) : total,
      download: entry ? span(entry.responseEnd, entry.responseStart) : 0,
      serverLag: body.data?.lagP99Ms ?? 0,
    }
  } catch {
    return { at: Date.now(), total: span(performance.now(), started), dns: 0, connect: 0, wait: 0, download: 0, serverLag: 0, failed: true }
  } finally {
    performance.clearResourceTimings()
  }
}

/** Pings the server every few seconds while the Performance tab is open and keeps the last readings. */
export function useNetworkProbe(): NetworkReading[] {
  const [readings, setReadings] = useState<NetworkReading[]>([])
  useEffect(() => {
    let live = true
    const tick = async () => {
      const reading = await probe()
      if (live) setReadings((list) => [...list, reading].slice(-KEEP))
    }
    void tick()
    const timer = setInterval(() => void tick(), EVERY_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [])
  return readings
}

/** Plain-words verdict on where the time goes, from the readings so far. */
export function networkVerdict(readings: NetworkReading[]): { tone: 'success' | 'warning' | 'danger'; text: string } | null {
  const good = readings.filter((reading) => !reading.failed)
  if (good.length < 3) return null
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
  const wait = median(good.map((reading) => reading.wait))
  const lag = median(good.map((reading) => reading.serverLag))
  if (lag >= 100) return { tone: 'danger', text: `The server is the slow part: its main thread is paused about ${lag} ms at a time, so even a tiny request waits. Look at the slowest requests and jobs below.` }
  if (wait >= 300) return { tone: 'warning', text: `A tiny request takes ${wait} ms to get its first byte back while the server is idle. The slowness is on the way (distance, the VPS network, the proxy), not in our code.` }
  return { tone: 'success', text: `A tiny request answers in ${wait} ms and the server is not stalling. The way to the VPS is healthy.` }
}
