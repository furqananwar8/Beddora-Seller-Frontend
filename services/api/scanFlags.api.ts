import { streamFailure } from '@/utils/sseStream'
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

/** What the flagged SKU looks like now, so a fix made elsewhere shows on the flag. */
export interface ScanFlagSubject {
  product: { id: number; name: string; upc: string | null } | null
  /** Channel listings bound to the SKU now (mapping flags only). */
  mappings: Array<{ channel: string; marketplace: string; channelSku: string; quantity: number }>
}

export interface ScanFlagSummary extends ScanFlagSubject {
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

export interface ScanFlagDetail extends Omit<ScanFlagSummary, 'fileCount' | keyof ScanFlagSubject> {
  files: ScanFlagFile[]
  events: ScanFlagEvent[]
}

export interface ScanFlagFilters {
  statuses?: ScanFlagStatus[]
  types?: ScanFlagType[]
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
      // a multi-select filter goes as one comma separated value
      query: ({ search, statuses, types, ...params }) => ({ url: '/barcode/flags', params: { ...params, search: search || undefined, status: statuses?.join(',') || undefined, type: types?.join(',') || undefined } }),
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

/** One file upload as the server keeps it (GET /barcode/flags/uploads) and streams it on `barcode.scan-flag-upload`. `containerId` holds the flag's id. */
export interface ServerFlagUpload {
  uploadId: string
  /** The flag the file is going to (the shared upload record calls it containerId). */
  containerId: number
  filename: string
  sizeBytes: number
  status: 'RECEIVING' | 'QUEUED' | 'STORING' | 'DONE' | 'FAILED'
  /** Overall, 0-100: the file reaching the server, then the server putting it in storage. */
  percent: number
  error?: string
  documentId?: string
}

/** What the server streams: the upload that moved plus the uploader's whole list. */
export interface FlagUploadEvent {
  type: 'progress' | 'done' | 'failed'
  data: ServerFlagUpload & { uploads: ServerFlagUpload[] }
}

export const SCAN_FLAG_UPLOAD_TOPIC = 'barcode.scan-flag-upload'

const flagsUrl = `${API_BASE_URL}/barcode/flags`

/**
 * Sends one file to a flag. The server counts the bytes as they arrive and streams the progress back (see `SCAN_FLAG_UPLOAD_TOPIC`),
 * so this only reports whether the request was accepted. `uploadId` is how that progress is matched to this file.
 */
export async function sendScanFlagFile(flagId: number, uploadId: string, file: File, signal: AbortSignal): Promise<void> {
  const body = new FormData()
  body.append('files', file)
  const response = await fetch(`${flagsUrl}/${flagId}/files`, {
    method: 'POST',
    credentials: 'include',
    body,
    signal,
    headers: { 'X-Upload-Id': uploadId, 'X-Upload-Name': encodeURIComponent(file.name), 'X-Upload-Size': String(file.size) },
  })
  if (response.ok) return
  const { message } = await streamFailure(response, 'The upload failed')
  throw new Error(message)
}

/** The uploader's uploads still going or just ended: catches a screen up after a reload or a missed event. Failing to reach it is harmless. */
export async function listScanFlagUploads(): Promise<ServerFlagUpload[]> {
  try {
    const response = await fetch(`${flagsUrl}/uploads`, { credentials: 'include' })
    if (!response.ok) return []
    return ((await response.json()) as { data?: ServerFlagUpload[] }).data ?? []
  } catch {
    return []
  }
}

/** Asks the server to forget an upload and take back its file, wherever it has got to. */
export const cancelScanFlagUpload = (uploadId: string) => void fetch(`${flagsUrl}/uploads/${uploadId}`, { method: 'DELETE', credentials: 'include' }).catch(() => undefined)
