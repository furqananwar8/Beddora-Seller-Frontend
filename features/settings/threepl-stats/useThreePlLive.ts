'use client'

import { useEffect, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { useGetThreePlStatsQuery, type ThreePlBudget, type ThreePlCall, type ThreePlJob } from '@/services/api/threepl.api'

/** How many calls the live feed keeps on screen. */
const FEED_LIMIT = 100

/**
 * The stats screen's data: one read to start (and again on a reconnect or a state change), then every API attempt,
 * the month's numbers and the job table arrive over the app's SSE stream and replace what is on screen.
 */
export function useThreePlLive() {
  const query = useGetThreePlStatsQuery()
  const [budget, setBudget] = useState<ThreePlBudget | null>(null)
  const [jobs, setJobs] = useState<ThreePlJob[]>([])
  const [calls, setCalls] = useState<ThreePlCall[]>([])

  useEffect(() => {
    if (!query.data) return
    setBudget(query.data.budget)
    setJobs(query.data.jobs)
    setCalls(query.data.calls)
  }, [query.data])

  useRealtime('threepl.call', (message) => {
    const call = message.data as unknown as ThreePlCall
    setCalls((current) => [call, ...current.filter((existing) => existing.id !== call.id)].slice(0, FEED_LIMIT))
  })
  useRealtime('threepl.budget', (message) => setBudget(message.data as unknown as ThreePlBudget))
  useRealtime('threepl.jobs', (message) => setJobs(message.data as unknown as ThreePlJob[]))

  return { budget, jobs, calls, configured: query.data?.configured ?? false, isLoading: query.isLoading, isError: query.isError }
}
