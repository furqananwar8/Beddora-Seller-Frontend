export const formatMoney = (value: number): string =>
  value.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatCurrencyAmount = (currency: string, value: number): string => `${currency} ${formatMoney(value)}`

/** "15% of PO" for an amount that was entered as a share of its purchase order's total; null for a manually typed amount. */
export const percentOfPoText = (percent: number | null | undefined): string | null => (percent == null ? null : `${Number(percent)}% of PO`)

/** Invoice and payment dates are calendar days, read as UTC. */
export { formatCalendarDay as formatDay } from '@/utils/format'

export const toDateInputValue = (value: string | Date): string => new Date(value).toISOString().slice(0, 10)

export const todayInputValue = (): string => new Date().toISOString().slice(0, 10)

/** Reference numbers start at 10001 so they always read as five digits. Keep in step with the backend's finance reference formatter. */
const REFERENCE_OFFSET = 10000
/** Requests show their real id, the same as the list's first column and the backend's formatter. */
export const formatRequestNo = (id: number): string => `Payment#${id}`
export const formatBatchNo = (id: number): string => `BP#${REFERENCE_OFFSET + id}`
export const formatDocNo = (id: number): string => `PP#${REFERENCE_OFFSET + id}`

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** What a request pays against: its invoice number, or the PO number for purchase-order and sample requests. */
export const requestReference = (request: { referenceType?: string; invoiceNo: string | null; purchaseOrder?: { poNo: string } | null }): string =>
  (request.referenceType === 'PURCHASE_ORDER' || request.referenceType === 'SAMPLE') && request.purchaseOrder ? request.purchaseOrder.poNo : (request.invoiceNo ?? '')
