import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { ExportEventData, ExportFormat, ExportReport, ExportScope, useRequestExportMutation } from '@/services/api/exports.api'
import { RealtimeMessage } from '@/services/realtime/topics'
import { downloadApiFile } from '@/utils/downloadFile'
import { useExportTracker } from '@/components/export-tracker/ExportTracker'
import { useApiFeedback } from './useApiFeedback'

type ExportMessage = RealtimeMessage<ExportEventData>

/** If the server never announces the file (dropped connection), the button frees itself after this long. */
const EXPORT_GIVE_UP_MS = 5 * 60 * 1000

export const EXPORT_IN_PROGRESS_MESSAGE = 'An export is already in progress. Please wait for it to finish downloading.'

/**
 * Exports a report in the background: queues it, then downloads the file as soon as the server announces it
 * over SSE (`export.ready`). Only exports this hook started are downloaded, so other tabs and screens stay quiet.
 *
 * One export at a time per hook: a second request is refused until the first has been downloaded (or has
 * failed), so repeated clicks can't queue identical files.
 */
export interface ReportExportOptions {
  /** What the toasts call the file: "Preparing your PDF…". Defaults to "export". */
  noun?: string
}

/** How far the export this hook started has got. */
export interface ExportProgress {
  percent: number
  stage: string
  note?: string
  /** When the wait began (ms), for the time left. */
  startedAt: number
  /** Someone else's build this one joined: their name. */
  startedBy?: string
}

export function useReportExport(report: ExportReport, { noun = 'export' }: ReportExportOptions = {}) {
  const [requestExport] = useRequestExportMutation()
  const { success, failure, info } = useApiFeedback()
  const tracker = useExportTracker()
  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  /** Set synchronously, so two clicks in the same tick can't both get through before state updates. */
  const busy = useRef(false)
  const mine = useRef(new Set<string>())
  /** An event can beat the POST response; keep it until the job id is known. */
  const early = useRef(new Map<string, ExportMessage>())
  const giveUp = useRef<ReturnType<typeof setTimeout>>()

  const release = useCallback(() => {
    clearTimeout(giveUp.current)
    busy.current = false
    setIsExporting(false)
    setProgress(null)
  }, [])

  useEffect(() => () => clearTimeout(giveUp.current), [])

  const settle = useCallback(
    async (message: ExportMessage) => {
      const { jobId, fileName, downloadPath } = message.data
      if (!mine.current.delete(jobId)) return
      tracker.done(jobId)
      try {
        if (message.type === 'export.failed' || !downloadPath) return failure(null, `The ${noun} failed. Please try again.`)
        await downloadApiFile(downloadPath, fileName ?? `${report}.xlsx`)
        success(`Your ${noun} is ready and has been downloaded.`)
      } catch (error) {
        failure(error, `Could not download the ${noun}`)
      } finally {
        release()
      }
    },
    [failure, noun, release, report, success, tracker]
  )

  useRealtime('export', (message) => {
    const event = message as ExportMessage
    if (event.data.report !== report) return
    if (event.type === 'export.progress') {
      if (mine.current.has(event.data.jobId)) setProgress((previous) => (previous ? { ...previous, percent: Math.max(previous.percent, event.data.percent ?? 0), stage: event.data.stage ?? previous.stage, note: event.data.note } : previous))
      return
    }
    if (mine.current.has(event.data.jobId)) void settle(event)
    else early.current.set(event.data.jobId, event)
  })

  const start = useCallback(
    async (format: ExportFormat, filters: Record<string, unknown>, scope?: ExportScope) => {
      if (busy.current) return info(EXPORT_IN_PROGRESS_MESSAGE)
      busy.current = true
      setIsExporting(true)
      setProgress({ percent: 0, stage: 'Starting', startedAt: Date.now() })
      giveUp.current = setTimeout(() => {
        mine.current.clear()
        release()
        failure(null, `The ${noun} is taking too long. Please try again.`)
      }, EXPORT_GIVE_UP_MS)
      try {
        const { jobId, status, fileName, downloadPath, startedBy } = await requestExport({ report, format, filters, scope }).unwrap()
        if (status === 'ready' && downloadPath) {
          // Built moments ago for the same filters: no wait
          try {
            await downloadApiFile(downloadPath, fileName ?? `${report}.xlsx`)
            success(`Your ${noun} was already prepared and has been downloaded.`)
          } catch (error) {
            failure(error, `Could not download the ${noun}`)
          } finally {
            release()
          }
          return
        }
        mine.current.add(jobId)
        tracker.track({ jobId, noun, startedBy })
        if (startedBy) {
          setProgress((previous) => (previous ? { ...previous, startedBy } : previous))
          info(`${startedBy} is already exporting this. It will download here too as soon as it is ready.`)
        } else info(`Preparing your ${noun}. It will download automatically when it is ready.`)
        const arrived = early.current.get(jobId)
        if (arrived) {
          early.current.delete(jobId)
          void settle(arrived)
        }
      } catch (error) {
        release()
        failure(error, `Could not start the ${noun}`)
      }
    },
    [failure, info, noun, release, report, requestExport, settle, success, tracker]
  )

  return { start, isExporting, progress }
}
