'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import {
  SCAN_FLAG_UPLOAD_TOPIC,
  cancelScanFlagUpload,
  listScanFlagUploads,
  sendScanFlagFile,
  type FlagUploadEvent,
  type ServerFlagUpload,
} from '@/services/api/scanFlags.api'

/** sending: reaching the server · queued: saved, waiting for storage · storing: the server is putting it in storage. */
export type UploadState = 'sending' | 'queued' | 'storing' | 'done' | 'failed'

export interface FlagUpload {
  /** Also the upload id the server knows it by. */
  key: string
  flagId: number
  name: string
  size: number
  /** 0-100 as the server reports it: the file reaching the server, then the server putting it in storage. */
  percent: number
  state: UploadState
  error?: string
}

const STATE_OF: Record<ServerFlagUpload['status'], UploadState> = { RECEIVING: 'sending', QUEUED: 'queued', STORING: 'storing', DONE: 'done', FAILED: 'failed' }
const settled = (state: UploadState) => state === 'done' || state === 'failed'
const POLL_MS = 2000

/**
 * Sends files to a flag one request each, with a progress bar per file driven by the server: it counts the bytes as they arrive, then
 * follows the file into storage, and streams the percentage on `barcode.scan-flag-upload` (the same path as container documents).
 * Polling the server's list is only the fallback for a missed event. A file that fails stays listed with its reason so it can be
 * tried again; the others carry on. `busy` is true until every file has settled.
 */
export function useFlagUploads(onSettled?: () => void) {
  const [uploads, setUploads] = useState<FlagUpload[]>([])
  const live = useRef<FlagUpload[]>([])
  const controllers = useRef(new Map<string, AbortController>())
  const files = useRef(new Map<string, File>())
  const polls = useRef(new Map<string, ReturnType<typeof setInterval>>())
  const settledCallback = useRef(onSettled)
  settledCallback.current = onSettled

  /** Every change goes through here, so a file that settles is announced exactly once. */
  const update = useCallback((change: (list: FlagUpload[]) => FlagUpload[]) => {
    const before = live.current
    const next = change(before)
    live.current = next
    setUploads(next)
    const was = new Map(before.map((item) => [item.key, item.state]))
    if (next.some((item) => settled(item.state) && was.has(item.key) && !settled(was.get(item.key)!))) settledCallback.current?.()
    for (const item of next) if (settled(item.state)) stopPolling(item.key)
  }, [])

  const stopPolling = (key: string) => {
    const timer = polls.current.get(key)
    if (timer) clearInterval(timer)
    polls.current.delete(key)
  }

  /** Folds what the server says about one file in. A file already settled here never moves again. */
  const apply = useCallback(
    (server: ServerFlagUpload) =>
      update((list) =>
        list.map((item) => {
          if (item.key !== server.uploadId || settled(item.state)) return item
          return { ...item, state: STATE_OF[server.status], percent: Math.max(item.percent, server.percent), error: server.error ?? item.error }
        })
      ),
    [update]
  )

  useRealtime(SCAN_FLAG_UPLOAD_TOPIC, (message) => apply((message as unknown as FlagUploadEvent).data))

  /** After the request is accepted the server carries on alone: ask for its list now, and again until the file settles (a missed event never leaves a bar stuck). */
  const follow = useCallback(
    (key: string) => {
      const catchUp = async () => (await listScanFlagUploads()).filter((upload) => upload.uploadId === key).forEach(apply)
      void catchUp()
      stopPolling(key)
      polls.current.set(key, setInterval(() => void catchUp(), POLL_MS))
    },
    [apply]
  )

  const start = useCallback(
    async (key: string, flagId: number, file: File) => {
      const controller = new AbortController()
      controllers.current.set(key, controller)
      files.current.set(key, file)
      try {
        await sendScanFlagFile(flagId, key, file, controller.signal)
        // Saved on the server. From here it no longer needs this page
        update((list) => list.map((item) => (item.key === key && item.state === 'sending' ? { ...item, state: 'queued', percent: Math.max(item.percent, 1) } : item)))
        follow(key)
      } catch (error) {
        if ((error as Error).name !== 'AbortError') update((list) => list.map((item) => (item.key === key && !settled(item.state) ? { ...item, state: 'failed', error: (error as Error).message || 'The upload failed' } : item)))
      } finally {
        controllers.current.delete(key)
      }
    },
    [update, follow]
  )

  /** Starts uploading `chosen` to the flag; resolves when every request has been answered (the server may still be storing). */
  const upload = useCallback(
    (flagId: number, chosen: File[]) => {
      const entries = chosen.map((file) => ({ key: crypto.randomUUID(), file }))
      update((list) => [...list, ...entries.map(({ key, file }): FlagUpload => ({ key, flagId, name: file.name, size: file.size, percent: 0, state: 'sending' }))])
      return Promise.all(entries.map(({ key, file }) => start(key, flagId, file)))
    },
    [update, start]
  )

  const retry = useCallback(
    (key: string) => {
      const item = live.current.find((candidate) => candidate.key === key)
      const file = files.current.get(key)
      if (!item || !file) return
      files.current.delete(key)
      update((list) => list.filter((candidate) => candidate.key !== key))
      void upload(item.flagId, [file])
    },
    [update, upload]
  )

  /** Stops a file that is still going (taking back whatever the server already has), or just drops a finished one from the list. */
  const dismiss = useCallback(
    (key: string) => {
      const item = live.current.find((candidate) => candidate.key === key)
      if (item && !settled(item.state)) {
        controllers.current.get(key)?.abort()
        cancelScanFlagUpload(key)
      }
      files.current.delete(key)
      stopPolling(key)
      update((list) => list.filter((candidate) => candidate.key !== key))
    },
    [update]
  )

  // The one thing a reload cannot save: a file still travelling from this browser to the server
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (controllers.current.size === 0) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      polls.current.forEach((timer) => clearInterval(timer))
    }
  }, [])

  return { uploads, upload, retry, dismiss, busy: uploads.some((item) => !settled(item.state)) }
}
