import React from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import type { ContainerItem, ContainerStatus, EtdAlert, FinalContainerStatus, PaymentFilterState, PaymentState, PoDestination, PoPayment, PoStatus, PurchaseInvoicePdfStatus, PurchaseInvoiceStatus } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { formatCalendarDay } from '@/utils/format'

/** Display numbers mirror the backend's: `PO-1042` is row 42. */
export const formatPoNo = (id: number): string => `PO-${1000 + id}`


/** New payment request against one PO: its supplier, currency and destination are preset and locked. */
export const newPaymentRequestHref = (id: number): string => `/dashboard/finance/payment-request/new?purchaseOrderId=${id}`

/** A payment request paying one purchase invoice, started with its supplier, number, date and expense. */
export const newPaymentRequestForInvoiceHref = (purchaseInvoiceId: number): string => `/dashboard/finance/payment-request/new?purchaseInvoiceId=${purchaseInvoiceId}`

/** A PO takes a new payment request while in progress and open. How much it still takes is capped when the request is made. */
export const canRequestPayment = (po: { status: PoStatus; isOpen: boolean; payment: PoPayment }): boolean =>
  po.status !== 'DRAFT' && po.status !== 'PENDING_APPROVAL' && po.isOpen

export const DESTINATION_LABEL: Record<PoDestination, string> = { US: 'USA', CA: 'CANADA' }

/** Every destination as toggle options, in label order; follows {@link DESTINATION_LABEL}. */
export const DESTINATION_OPTIONS = (Object.keys(DESTINATION_LABEL) as PoDestination[]).map((value) => ({ value, label: DESTINATION_LABEL[value] }))

/** A light tint per destination country, so USA and Canada rows tell apart at a glance (blue for USA, red for Canada). */
export const DESTINATION_ROW_TINT: Record<PoDestination, string> = {
  US: 'bg-sky-50 hover:bg-sky-100/70',
  CA: 'bg-red-50 hover:bg-red-100/70',
}

export const PO_STATUS_META: Record<PoStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'DRAFT', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'PENDING FOR APPROVAL', tone: 'warning' },
  APPROVED: { label: 'APPROVED', tone: 'success' },
  IN_PROGRESS: { label: 'IN PRODUCTION', tone: 'info' },
  READY_TO_SHIP: { label: 'READY TO SHIP', tone: 'info' },
  PARTIALLY_PACKED: { label: 'PARTIALLY PACKED', tone: 'warning' },
  FULLY_PACKED: { label: 'FULLY PACKED', tone: 'success' },
  SHORT_CLOSED: { label: 'SHORT CLOSED', tone: 'danger' },
  PARTIALLY_SHIPPED: { label: 'PARTIALLY SHIPPED', tone: 'info' },
  FULLY_SHIPPED: { label: 'FULLY SHIPPED', tone: 'success' },
  RECEIVED: { label: 'RECEIVED', tone: 'success' },
}

export const PAYMENT_META: Record<PaymentState, { label: string; tone: StatusTone }> = {
  UNPAID: { label: 'UNPAID', tone: 'danger' },
  PARTIALLY_PAID: { label: 'PARTIALLY PAID', tone: 'warning' },
  PAID: { label: 'PAID', tone: 'success' },
}

/** The payment filter's options: each state, and the POs with no request of their own. */
export const PAYMENT_FILTER_META: Record<PaymentFilterState, { label: string }> = { NONE: { label: 'NO REQUEST' }, ...PAYMENT_META }

export const PoStatusBadge: React.FC<{ status: PoStatus }> = ({ status }) => <StatusBadge label={PO_STATUS_META[status].label} tone={PO_STATUS_META[status].tone} />

export const PaymentBadge: React.FC<{ payment: PoPayment; withPercent?: boolean }> = ({ payment, withPercent }) => (
  <span className="inline-flex flex-col items-center gap-0.5">
    {payment.status ? <StatusBadge label={PAYMENT_META[payment.status].label} tone={PAYMENT_META[payment.status].tone} /> : <span className="text-text-muted">-</span>}
    {withPercent && payment.status === 'PARTIALLY_PAID' && (
      <span className="text-xs text-text-muted">{payment.paidPercent >= 100 ? 'Paid in full · awaiting confirmation' : `${payment.paidPercent}% paid`}</span>
    )}
  </span>
)

/** From the production date onward: the goods are being made. Mirrors the server's rule. */
export const isInProduction = (po: { status: PoStatus }): boolean => po.status !== 'DRAFT' && po.status !== 'PENDING_APPROVAL' && po.status !== 'APPROVED'

/** The production date can be set once the PO is approved, while it is open. Mirrors the server's rule. */
export const canSetProductionDate = (po: { status: PoStatus; isOpen: boolean }): boolean => po.isOpen && isApprovedPo(po)

/** "Ready To Ship" (actions menu): an open PO in production (IN PRODUCTION) that was not marked yet. Mirrors the server's rule. */
export const canMarkReadyToShip = (po: { status: PoStatus; isOpen: boolean }): boolean => po.isOpen && po.status === 'IN_PROGRESS'

/** The ARD can be set once the PO is in production, while it is open. Mirrors the server's rule. */
export const canSetArd = (po: { status: PoStatus; isOpen: boolean }): boolean => po.isOpen && isInProduction(po)

export const OpenBadge: React.FC<{ isOpen: boolean }> = ({ isOpen }) => <StatusBadge label={isOpen ? 'OPEN' : 'CLOSED'} tone={isOpen ? 'info' : 'neutral'} />

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** "5 days left · daily email", "Overdue 4 days · emailed daily", or "No alerts" once closed or shipped. */
export function etdCaption({ level, daysLeft, shipped }: EtdAlert): string {
  if (shipped) return 'Shipped · no alerts'
  if (level === 'NONE') return 'No alerts'
  if (level === 'OVERDUE') return `Overdue ${plural(Math.abs(daysLeft), 'day')} · daily email`
  if (level === 'SOON') return daysLeft === 0 ? 'Due today · daily email' : `${plural(daysLeft, 'day')} left · daily email`
  return `${plural(daysLeft, 'day')} left`
}

const ETD_PILL: Record<EtdAlert['level'], string> = {
  OVERDUE: 'bg-danger-600 text-white',
  SOON: 'border border-warning-500 bg-warning-50 text-warning-700',
  OK: 'border border-success-500 bg-success-50 text-success-700',
  NONE: 'bg-secondary-100 text-secondary-700',
}

/** ETD date coloured by how close it is: green > 10 days, orange ≤ 10, orange-red overdue, grey when no longer tracked. */
export const EtdBadge: React.FC<{ etd: string; alert: EtdAlert; withCaption?: boolean }> = ({ etd, alert, withCaption = true }) => (
  <span className="inline-flex flex-col items-center gap-0.5">
    <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', ETD_PILL[alert.level])}>{formatCalendarDay(etd)}</span>
    {withCaption && <span className={cn('whitespace-nowrap text-xs', alert.level === 'OVERDUE' ? 'font-medium text-danger-600' : 'text-text-muted')}>{etdCaption(alert)}</span>}
  </span>
)

export const formatPlNo = (id: number): string => `PL#${5000 + id}`

/** A packaging list's suppliers (one per PO, a list may span several), for display. */
export const supplierNames = (suppliers: ReadonlyArray<{ name: string }>): string => suppliers.map((supplier) => supplier.name).join(', ') || '—'

/** Packaging lists narrowed to one PO. */
export const poPackagingListsHref = (id: number): string => `/dashboard/procurement/packaging-lists?purchaseOrderId=${id}`

/** New packaging list starting from one PO (its supplier and the PO preselected). */
export const newPackagingListHref = (purchaseOrderId?: number): string =>
  `/dashboard/procurement/packaging-lists/new${purchaseOrderId ? `?purchaseOrderId=${purchaseOrderId}` : ''}`

/** A PO can be packed once approved and while open. */
/** Approved POs: they can be packed, paid and shipped. Mirrors the server's rule. */
export const isApprovedPo = (po: { status: PoStatus }): boolean => po.status !== 'DRAFT' && po.status !== 'PENDING_APPROVAL'

export const isPackable = (po: { status: PoStatus; isOpen: boolean }): boolean => isApprovedPo(po) && po.isOpen

/** Where a container is in its life: booked, on one of its shipping legs, or delivered. Mirrors the server's policy. */
export type ContainerStage = 'notBooked' | 'booked' | 'shipping' | 'delivered' | 'atWarehouse' | 'received'

/** In lifecycle order. Which statuses the form may set comes from the server (`permissions.statuses`). */
export const CONTAINER_STATUS_META: Record<ContainerStatus, { label: string; tone: StatusTone; stage: ContainerStage }> = {
  NOT_BOOKED: { label: 'NOT BOOKED', tone: 'warning', stage: 'notBooked' },
  BOOKED: { label: 'BOOKED', tone: 'neutral', stage: 'booked' },
  IN_TRANSIT: { label: 'IN TRANSIT', tone: 'info', stage: 'shipping' },
  ON_RAIL: { label: 'ON RAIL', tone: 'info', stage: 'shipping' },
  ON_BOARD: { label: 'ON BOARD', tone: 'info', stage: 'shipping' },
  ARRIVED_AT_PORT: { label: 'ARRIVAL AT PORT', tone: 'info', stage: 'shipping' },
  CUSTOMS_CLEARED: { label: 'CUSTOMS CLEARED', tone: 'info', stage: 'shipping' },
  OUT_FOR_DELIVERY: { label: 'OUT FOR DELIVERY', tone: 'info', stage: 'shipping' },
  DELIVERED: { label: 'DELIVERED', tone: 'success', stage: 'delivered' },
  DELIVERED_AT_WAREHOUSE: { label: 'DELIVERED TO WAREHOUSE', tone: 'warning', stage: 'atWarehouse' },
  DELIVERED_TO_AMAZON: { label: 'DELIVERED TO AMAZON', tone: 'success', stage: 'received' },
  DELIVERED_TO_AWD: { label: 'DELIVERED TO AWD', tone: 'success', stage: 'received' },
  GOODS_RECEIVED: { label: 'GOODS RECEIVED', tone: 'success', stage: 'received' },
}

/** Delivered to the warehouse (waiting in Inbound Receiving): nothing on the container can change. Every other status leaves its details editable. */
export const isLockedStatus = (status: ContainerStatus): boolean => containerStatusMeta(status).stage === 'atWarehouse'

/** The three places "Mark as final" offers, in the order shown. */
export const FINAL_STATUS_OPTIONS: Array<{ status: FinalContainerStatus; label: string; hint: string }> = [
  { status: 'DELIVERED_AT_WAREHOUSE', label: 'Delivered to warehouse', hint: 'Goes to Inbound Receiving' },
  { status: 'DELIVERED_TO_AMAZON', label: 'Delivered to Amazon (floor loaded)', hint: 'No receiving step' },
  { status: 'DELIVERED_TO_AWD', label: 'Delivered to AWD', hint: 'No receiving step' },
]

export const CONTAINER_STATUSES = Object.keys(CONTAINER_STATUS_META) as ContainerStatus[]

/** A container's status display; a status this build doesn't know shows as plain text, not a crashed page. */
export const containerStatusMeta = (status: string) =>
  CONTAINER_STATUS_META[status as ContainerStatus] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' as StatusTone, stage: 'shipping' as ContainerStage }

/** Whether a container has left and is not delivered yet (only its ETA can change). */
export const isShipping = (status: ContainerStatus): boolean => CONTAINER_STATUS_META[status].stage === 'shipping'

/** How a container is called on screen: its shipping-line number when known, else our CID reference. */
export const containerLabel = (container: { containerNo: string; containerNumber: string | null }): string => container.containerNumber ?? container.containerNo

export const ContainerStatusBadge: React.FC<{ status: ContainerStatus }> = ({ status }) => <StatusBadge label={containerStatusMeta(status).label} tone={containerStatusMeta(status).tone} />

/** A placeholder container made from a packaging list's request, waiting for its number, bill of lading and dates. */
export const NeedsDetailsBadge: React.FC = () => <StatusBadge label="NEEDS DETAILS" tone="warning" />

/** Packed CBM against the target band: room for more inventory, or too much; nothing when it is inside the band. */
export const ContainerFillBadge: React.FC<{ fill: ContainerItem['fill'] }> = ({ fill }) =>
  fill && fill.state !== 'OK' ? (
    <span title={`Target ${fill.min} to ${fill.max} CBM · ${fill.cbm.toFixed(2)} packed`}>
      <StatusBadge label={fill.state === 'UNDER' ? `${fill.gap.toFixed(2)} CBM FREE` : `${fill.gap.toFixed(2)} CBM OVER`} tone={fill.state === 'UNDER' ? 'info' : 'danger'} />
    </span>
  ) : null

/** Status labels are UPPERCASE across Procurement and Finance; these match the payment request / payment process ones. */
export const PURCHASE_INVOICE_STATUS_META: Record<PurchaseInvoiceStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'DRAFT', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'PENDING FOR APPROVAL', tone: 'warning' },
  REJECTED: { label: 'REJECTED', tone: 'danger' },
  PAYMENT_PENDING: { label: 'PAYMENT PENDING', tone: 'info' },
  PARTIALLY_PAID: { label: 'PARTIALLY PAID', tone: 'warning' },
  PAID: { label: 'PAID', tone: 'success' },
}

/** Approved invoices (their status then follows what has been paid): the ones packaging lists are built from. */
export const isInvoiced = (status: PurchaseInvoiceStatus): boolean => status === 'PAYMENT_PENDING' || status === 'PARTIALLY_PAID' || status === 'PAID'

export const PURCHASE_INVOICE_STATUSES = Object.keys(PURCHASE_INVOICE_STATUS_META) as PurchaseInvoiceStatus[]

export const PurchaseInvoiceStatusBadge: React.FC<{ status: PurchaseInvoiceStatus }> = ({ status }) => (
  <StatusBadge label={PURCHASE_INVOICE_STATUS_META[status].label} tone={PURCHASE_INVOICE_STATUS_META[status].tone} />
)

export const PDF_STATUS_META: Record<PurchaseInvoicePdfStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'GENERATING', tone: 'neutral' },
  READY: { label: 'READY', tone: 'success' },
  FAILED: { label: 'FAILED', tone: 'danger' },
}

export const PURCHASE_INVOICES_URL = '/dashboard/procurement/purchase-invoices'

/** New purchase invoice (a PI) raised from one PO; the batches are picked on the form. */
export const newPurchaseInvoiceHref = (purchaseOrderId: number): string => `${PURCHASE_INVOICES_URL}/new?purchaseOrderId=${purchaseOrderId}`

/** Purchase invoices narrowed to one PO. */
export const poPurchaseInvoicesHref = (purchaseOrderId: number): string => `${PURCHASE_INVOICES_URL}?purchaseOrderId=${purchaseOrderId}`
