import type { StatusTone } from '@/components/status-badge/StatusBadge'
import type { DispatchStatus, DispatchType } from '@/services/api/stockDispatch.api'

export const DISPATCH_BASE = '/dashboard/shipping/stock-dispatch'

export const DISPATCH_TYPE_LABEL: Record<DispatchType, string> = {
  INTERCOMPANY_TRANSFER: 'Intercompany Transfer',
  WHOLESALE_B2B: 'Wholesale / B2B Sale',
}

export const DISPATCH_TYPE_OPTIONS = (Object.keys(DISPATCH_TYPE_LABEL) as DispatchType[]).map((value) => ({ value, label: DISPATCH_TYPE_LABEL[value] }))

/** In the order a dispatch moves through them. */
export const DISPATCH_STATUS_META: Record<DispatchStatus, { label: string; tone: StatusTone }> = {
  PENDING_SHIPMENT: { label: 'Pending shipment', tone: 'warning' },
  INTRANSIT: { label: 'In transit', tone: 'info' },
  SHIPPED: { label: 'Shipped', tone: 'success' },
}

export const DISPATCH_STATUSES = Object.keys(DISPATCH_STATUS_META) as DispatchStatus[]

export const DISPATCH_STATUS_OPTIONS = DISPATCH_STATUSES.map((value) => ({ value, label: DISPATCH_STATUS_META[value].label }))

/** Statuses a dispatch may be set to: where it is now, or any later step. */
export const forwardStatuses = (from: DispatchStatus): DispatchStatus[] => DISPATCH_STATUSES.slice(DISPATCH_STATUSES.indexOf(from))

/** Once shipped a dispatch is final. */
export const isDispatchEditable = (status: DispatchStatus): boolean => status !== 'SHIPPED'
