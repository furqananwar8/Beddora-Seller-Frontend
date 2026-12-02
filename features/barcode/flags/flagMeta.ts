import type { ScanFlagEventKind, ScanFlagType } from '@/services/api/scanFlags.api'

export const FLAG_TYPES: ScanFlagType[] = ['UPC_MISSING', 'UPC_WRONG', 'MAPPING_WRONG', 'LABEL_DAMAGED', 'OTHER']

export const FLAG_TYPE_LABEL: Record<ScanFlagType, string> = {
  UPC_MISSING: 'UPC missing',
  UPC_WRONG: 'UPC wrong',
  MAPPING_WRONG: 'Mapping not right',
  LABEL_DAMAGED: 'Label damaged / unreadable',
  OTHER: 'Other',
}

export const FLAG_TYPE_BADGE: Record<ScanFlagType, 'error' | 'warning' | 'secondary'> = {
  UPC_MISSING: 'error',
  UPC_WRONG: 'error',
  MAPPING_WRONG: 'warning',
  LABEL_DAMAGED: 'secondary',
  OTHER: 'secondary',
}

export const flagCode = (id: number) => `SF#${id}`

export const EVENT_LABEL: Record<ScanFlagEventKind, string> = {
  FLAGGED: 'Flagged',
  FILE_ADDED: 'Added a file',
  REMINDER: 'Reminder sent',
  COMMENT: 'Comment',
  RESOLVED: 'Resolved',
  REOPENED: 'Reopened',
}

export const MAX_FILES = 5
export const MAX_FILE_MB = 10

export const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export const flagWhen = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
