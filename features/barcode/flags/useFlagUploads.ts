'use client'

import { useCallback, useRef, useState } from 'react'
import { uploadScanFlagFile } from '@/services/api/scanFlags.api'

export type UploadState = 'sending' | 'done' | 'failed'

export interface FlagUpload {
  key: string
  name: string
  size: number
  percent: number
  state: UploadState
  error?: string
}

/**
 * Sends files to a flag one request each, with a progress bar per file. A file that fails stays in the list with its reason
 * so it can be tried again; the others carry on. `busy` is true while any file is still travelling.
 */
export function useFlagUploads(onSettled?: () => void) {
  const [uploads, setUploads] = useState<FlagUpload[]>([])
  const cancels = useRef(new Map<string, () => void>())
  const files = useRef(new Map<string, { flagId: number; file: File }>())

  const patch = useCallback((key: string, change: Partial<FlagUpload>) => setUploads((list) => list.map((item) => (item.key === key ? { ...item, ...change } : item))), [])

  const start = useCallback(
    (key: string, flagId: number, file: File) => {
      files.current.set(key, { flagId, file })
      patch(key, { percent: 0, state: 'sending', error: undefined })
      const { promise, cancel } = uploadScanFlagFile(flagId, file, (percent) => patch(key, { percent }))
      cancels.current.set(key, cancel)
      return promise
        .then(() => patch(key, { percent: 100, state: 'done' }))
        .catch((error: Error) => patch(key, { state: 'failed', error: error.message }))
        .finally(() => {
          cancels.current.delete(key)
          onSettled?.()
        })
    },
    [patch, onSettled]
  )

  /** Starts uploading `chosen` to the flag; resolves when every one has finished (or failed). */
  const upload = useCallback(
    (flagId: number, chosen: File[]) => {
      const entries = chosen.map((file) => ({ key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, file }))
      setUploads((list) => [...list, ...entries.map(({ key, file }) => ({ key, name: file.name, size: file.size, percent: 0, state: 'sending' as const }))])
      return Promise.all(entries.map(({ key, file }) => start(key, flagId, file)))
    },
    [start]
  )

  const retry = useCallback(
    (key: string) => {
      const kept = files.current.get(key)
      if (kept) void start(key, kept.flagId, kept.file)
    },
    [start]
  )

  const dismiss = useCallback((key: string) => {
    cancels.current.get(key)?.()
    files.current.delete(key)
    setUploads((list) => list.filter((item) => item.key !== key))
  }, [])

  const clear = useCallback(() => setUploads((list) => list.filter((item) => item.state === 'sending')), [])

  return { uploads, upload, retry, dismiss, clear, busy: uploads.some((item) => item.state === 'sending') }
}
