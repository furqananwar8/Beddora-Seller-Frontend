import { API_BASE_URL, baseApi } from './baseApi'
import { unwrap, type Page, type PageParams } from './finance.api'
import type { ScanScenario } from './barcode.api'

export type ScanFlagType = 'UPC_MISSING' | 'UPC_WRONG' | 'MAPPING_WRONG' | 'LABEL_DAMAGED' | 'OTHER'
export type ScanFlagStatus = 'OPEN' | 'RESOLVED'
export type ScanFlagEventKind = 'FLAGGED' | 'FILE_ADDED' | 'REMINDER' | 'COMMENT' | 'RESOLVED' | 'REOPENED'

interface PersonRef {
  id: number
  name: string | null
}

export interface ScanFlagSummary {
  id: number
  scenario: ScanScenario
  sourceId: string
  sourceRef: string
  sessionId: number | null
  sku: string | null
  code: string | null
  type: ScanFlagType
  note: string
  status: ScanFlagStatus
  flaggedBy: PersonRef
  resolvedBy: PersonRef | null
  resolutionNote: string | null
  resolvedAt: string | null
  reminderCount: number
  fileCount: number
  createdAt: string
}

export interface ScanFlagFile {
  id: string
  originalName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
  uploadedBy: PersonRef
}

export interface ScanFlagEvent {
  id: number
  kind: ScanFlagEventKind
  text: string | null
  createdAt: string
  actor: PersonRef | null
}

export interface ScanFlagDetail extends Omit<ScanFlagSummary, 'fileCount'> {
  files: ScanFlagFile[]
  events: ScanFlagEvent[]
}

export interface ScanFlagFilters {
  status?: ScanFlagStatus
  type?: ScanFlagType
  sessionId?: number
  scenario?: ScanScenario
  sourceId?: string
  search?: string
}

/** A flag raised from a running session (the record comes from it) or from the Scan items dialog (the record is named). */
export interface NewScanFlag {
  type: ScanFlagType
  note: string
  sessionId?: number
  scenario?: ScanScenario
  sourceId?: string
  sourceRef?: string
  sku?: string
  code?: string
}

export interface ScanFlagSummaryCounts {
  open: number
  skus: string[]
  codes: string[]
}

export const scanFlagsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getScanFlags: b.query<Page<ScanFlagSummary>, PageParams & ScanFlagFilters>({
      query: ({ search, ...params }) => ({ url: '/barcode/flags', params: { ...params, search: search || undefined } }),
      providesTags: ['ScanFlags'],
    }),
    getScanFlagCounts: b.query<ScanFlagSummaryCounts, { sessionId?: number; scenario?: ScanScenario; sourceId?: string } | void>({
      query: (params) => ({ url: '/barcode/flags/summary', params: params ?? undefined }),
      transformResponse: unwrap,
      providesTags: ['ScanFlags'],
    }),
    getScanFlag: b.query<ScanFlagDetail, number>({
      query: (id) => `/barcode/flags/${id}`,
      transformResponse: unwrap,
      providesTags: ['ScanFlags'],
    }),
    createScanFlag: b.mutation<ScanFlagDetail, NewScanFlag>({
      query: (body) => ({ url: '/barcode/flags', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanFlags'],
    }),
    commentOnScanFlag: b.mutation<ScanFlagDetail, { id: number; text: string }>({
      query: ({ id, text }) => ({ url: `/barcode/flags/${id}/comments`, method: 'POST', body: { text } }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanFlags'],
    }),
    resolveScanFlag: b.mutation<ScanFlagDetail, { id: number; note: string }>({
      query: ({ id, note }) => ({ url: `/barcode/flags/${id}/resolve`, method: 'POST', body: { note } }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanFlags'],
    }),
    reopenScanFlag: b.mutation<ScanFlagDetail, number>({
      query: (id) => ({ url: `/barcode/flags/${id}/reopen`, method: 'POST' }),
      transformResponse: unwrap,
      invalidatesTags: ['ScanFlags'],
    }),
    removeScanFlagFile: b.mutation<void, { id: number; fileId: string }>({
      query: ({ id, fileId }) => ({ url: `/barcode/flags/${id}/files/${fileId}`, method: 'DELETE' }),
      invalidatesTags: ['ScanFlags'],
    }),
  }),
})

export const {
  useGetScanFlagsQuery,
  useGetScanFlagCountsQuery,
  useGetScanFlagQuery,
  useCreateScanFlagMutation,
  useCommentOnScanFlagMutation,
  useResolveScanFlagMutation,
  useReopenScanFlagMutation,
  useRemoveScanFlagFileMutation,
} = scanFlagsApi

/** Where a flag's file is downloaded from (the session cookie authorises it). */
export const scanFlagFileUrl = (flagId: number, fileId: string) => `${API_BASE_URL}/barcode/flags/${flagId}/files/${fileId}`

/**
 * Sends one file to a flag, reporting how much of it has reached the server. One request per file, so each file has its own bar
 * and one failing never stops the others.
 */
export function uploadScanFlagFile(flagId: number, file: File, onProgress: (percent: number) => void): { promise: Promise<void>; cancel: () => void } {
  const request = new XMLHttpRequest()
  const promise = new Promise<void>((resolve, reject) => {
    request.open('POST', `${API_BASE_URL}/barcode/flags/${flagId}/files`)
    request.withCredentials = true
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) return resolve()
      let message = 'The file could not be uploaded'
      try {
        message = JSON.parse(request.responseText)?.error ?? JSON.parse(request.responseText)?.message ?? message
      } catch {
        /* keep the generic message */
      }
      reject(new Error(message))
    }
    request.onerror = () => reject(new Error('The connection dropped while uploading'))
    request.onabort = () => reject(new Error('Cancelled'))
    const body = new FormData()
    body.append('files', file)
    request.send(body)
  })
  return { promise, cancel: () => request.abort() }
}
