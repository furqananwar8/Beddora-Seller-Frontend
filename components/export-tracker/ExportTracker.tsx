'use client'

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { ExportProgressPanel, etaSeconds, formatEta } from '@/components/export-button/ExportProgressPanel'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { Modal } from '@/design-system/modals'
import type { ExportProgress } from '@/hooks/useReportExport'
import type { ExportEventData } from '@/services/api/exports.api'
import type { RealtimeMessage } from '@/services/realtime/topics'

export interface TrackedExport extends ExportProgress {
  jobId: string
  /** What the file is called to the user ("packaging lists export"). */
  noun: string
}

interface ExportTrackerApi {
  /** Starts showing a running export (its progress arrives over SSE by itself). */
  track: (job: { jobId: string; noun: string; startedBy?: string }) => void
  /** The export is over (downloaded or failed): stop showing it. */
  done: (jobId: string) => void
}

const noop: ExportTrackerApi = { track: () => undefined, done: () => undefined }
const ExportTrackerContext = createContext<ExportTrackerApi>(noop)

/** How a screen tells the one tracker (bottom right of every dashboard page) about an export it started. */
export const useExportTracker = () => useContext(ExportTrackerContext)

type Progress = Pick<ExportProgress, 'percent' | 'stage' | 'note'>

/**
 * Keeps every export this browser tab is waiting on, whichever screen started it, and shows them in one place: a small card
 * at the bottom right that stays while the user moves around. One export shows its bar; several show a count, and a click lists each.
 */
export const ExportTrackerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [jobs, setJobs] = useState<TrackedExport[]>([])
  const [open, setOpen] = useState(false)
  /** Progress that arrived before its export was registered (the event can beat the POST response). */
  const early = useRef(new Map<string, Progress>())

  const track = useCallback<ExportTrackerApi['track']>(({ jobId, noun, startedBy }) => {
    const seen = early.current.get(jobId)
    early.current.delete(jobId)
    setJobs((current) => (current.some((job) => job.jobId === jobId) ? current : [...current, { jobId, noun, startedBy, percent: seen?.percent ?? 0, stage: seen?.stage ?? 'Starting', note: seen?.note, startedAt: Date.now() }]))
  }, [])

  const done = useCallback((jobId: string) => {
    early.current.delete(jobId)
    setJobs((current) => {
      const left = current.filter((job) => job.jobId !== jobId)
      if (left.length === 0) setOpen(false)
      return left
    })
  }, [])

  useRealtime('export', (message) => {
    const event = message as RealtimeMessage<ExportEventData>
    if (event.type !== 'export.progress') return
    const next: Progress = { percent: event.data.percent ?? 0, stage: event.data.stage ?? 'Working', note: event.data.note }
    setJobs((current) => {
      if (!current.some((job) => job.jobId === event.data.jobId)) {
        early.current.set(event.data.jobId, next)
        return current
      }
      return current.map((job) => (job.jobId === event.data.jobId ? { ...job, ...next, percent: Math.max(job.percent, next.percent) } : job))
    })
  })

  const api = useMemo(() => ({ track, done }), [track, done])

  return (
    <ExportTrackerContext.Provider value={api}>
      {children}
      <ExportTrackerToast jobs={jobs} onOpen={() => setOpen(true)} />
      <Modal isOpen={open && jobs.length > 0} onClose={() => setOpen(false)} title={jobs.length === 1 ? 'Export in progress' : `${jobs.length} exports in progress`} size="md" closeOnEscape closeOnBackdropClick>
        <ul className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
          {jobs.map((job) => (
            <li key={job.jobId} className="flex flex-col gap-2 border-b border-border pb-4 last:border-0 last:pb-0">
              <p className="text-sm font-semibold capitalize text-text-primary">{job.noun}</p>
              <ExportProgressPanel progress={job} noun={job.noun} />
            </li>
          ))}
        </ul>
      </Modal>
    </ExportTrackerContext.Provider>
  )
}

/** The card itself: nothing while no export runs; one export's bar, or a count when there are several. */
const ExportTrackerToast: React.FC<{ jobs: TrackedExport[]; onOpen: () => void }> = ({ jobs, onOpen }) => {
  if (jobs.length === 0) return null
  const single = jobs.length === 1 ? jobs[0] : null
  const percent = Math.round(jobs.reduce((sum, job) => sum + job.percent, 0) / jobs.length)
  const eta = single ? etaSeconds(single.percent, single.startedAt, Date.now()) : null
  return (
    <button
      type="button"
      onClick={onOpen}
      className="fixed bottom-20 right-4 z-[60] flex w-72 flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-left shadow-lg hover:bg-secondary-50"
      aria-label={single ? `Exporting ${single.noun}: ${single.percent}%. Show details` : `${jobs.length} exports running. Show details`}
    >
      <span className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <Download className="h-4 w-4 text-primary-600" aria-hidden />
        {single ? <span className="truncate capitalize">{single.noun}</span> : `${jobs.length} exports running`}
        <span className="ml-auto tabular-nums text-xs font-normal text-text-muted">{percent}%</span>
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-secondary-100">
        <span className="block h-full rounded-full bg-primary-600 transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </span>
      <span className="text-xs text-text-muted">{single ? `${single.stage}${eta !== null ? ` · about ${formatEta(eta)} left` : ''}` : 'Click to see each one'}</span>
    </button>
  )
}
