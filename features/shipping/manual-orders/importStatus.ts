import type { StatusTone } from '@/components/status-badge/StatusBadge'
import type { ImportStatus } from './types'

export const IMPORT_STATUS: Record<ImportStatus, { label: string; tone: StatusTone }> = {
  PARSING: { label: 'Reading documents', tone: 'info' },
  NEEDS_MAPPING: { label: 'Needs SKU mapping', tone: 'warning' },
  REVIEW: { label: 'In review', tone: 'warning' },
  CREATING: { label: 'Creating orders', tone: 'info' },
  DONE: { label: 'Orders created', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
}

/** Where the Custom Orders screens live. */
export const CUSTOM_ORDERS_HREF = '/dashboard/shipping/custom-orders'
