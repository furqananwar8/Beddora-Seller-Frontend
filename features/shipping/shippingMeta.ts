import { format, isValid, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import type { StatusTone } from '@/components/status-badge/StatusBadge'
import type { ChannelId, PlatformId, ChannelOrderRef, Fulfillment, Handover, Incoterm, ParcelStatus, PriceBreakdown, ProviderId, Rate } from './types'

export const SHIPPING_BASE = '/dashboard/shipping'
export const ORDERS_HREF = `${SHIPPING_BASE}/orders`
/** The Shipment tab (create a manual shipment) of the Orders screen. */
export const CREATE_HREF = `${ORDERS_HREF}?tab=shipment`
export const FBM_DASHBOARD_HREF = `${SHIPPING_BASE}/fbm-dashboard`
/** The Orders tab (the list): where the booking screens send you back to. */
export const ORDERS_LIST_HREF = `${ORDERS_HREF}?tab=orders`
/** Get rates and book several To Book orders at once; the orders come from the Orders list's selection. */
export const BULK_BOOK_HREF = `${ORDERS_HREF}/bulk`
/** Where a marketplace SKU is bound to one of our products. */
export const SKU_MAPPER_HREF = '/dashboard/inventory/sku-mapping'
/** Rates › Booking for one channel order. */
export const bookOrderHref = ({ channel, market, orderId }: ChannelOrderRef) => `${ORDERS_HREF}/book?${new URLSearchParams({ channel, market, orderId }).toString()}`
/** The Orders list searched for one order. */
export const orderSearchHref = (orderId: string) => `${ORDERS_HREF}?${new URLSearchParams({ search: orderId }).toString()}`
/** The Orders list opens this shipment's booking drawer. */
export const bookingHref = (id: number) => `${ORDERS_HREF}?shipment=${id}`
/** Create shipment, resuming a saved draft. */
export const draftHref = (id: number) => `${CREATE_HREF}&draft=${id}`

export const PROVIDER_LABEL: Record<ProviderId, string> = { stallion: 'Stallion Express', shippo: 'Shippo', uniuni: 'UniUni', fedex: 'FedEx' }
export const PROVIDERS = Object.keys(PROVIDER_LABEL) as ProviderId[]
export const CHANNEL_LABEL: Record<ChannelId, string> = { walmart: 'Walmart', amazon: 'Amazon', temu: 'Temu', shopify: 'Shopify', wayfair: 'Wayfair', bestbuy: 'Best Buy', walmart_retail: 'Walmart Retail', faire: 'Faire', shein: 'Shein' }
/** Every platform a manual shipment can be for: the connected channels, then the ones with no order feed. */
export const PLATFORM_LABEL: Record<PlatformId, string> = { ...CHANNEL_LABEL, tiktok: 'TikTok' }

export const STATUS_TONE: Record<ParcelStatus, StatusTone> = {
  BOOKING: 'neutral',
  FAILED: 'danger',
  LABEL_CREATED: 'neutral',
  IN_TRANSIT: 'info',
  OUT_FOR_DELIVERY: 'info',
  EXCEPTION: 'danger',
  DELIVERED: 'success',
  RETURNED: 'warning',
  VOID_PENDING: 'warning',
  VOIDED: 'neutral',
  CARRIER_LOST: 'danger',
}

/** Filter labels; rows show the server's `statusLabel` (which adds the detail after a dash). */
export const STATUS_LABEL: Record<ParcelStatus, string> = {
  BOOKING: 'Booking',
  FAILED: 'Failed',
  LABEL_CREATED: 'Label Created',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out For Delivery',
  EXCEPTION: 'Exception',
  DELIVERED: 'Delivered',
  RETURNED: 'Returned',
  VOID_PENDING: 'Void Pending',
  VOIDED: 'Voided',
  CARRIER_LOST: 'Carrier Lost',
}

export const FULFILLMENT_META: Record<Fulfillment, { label: string; tone: StatusTone }> = {
  NOT_READY: { label: 'Not Ready', tone: 'neutral' },
  TO_BOOK: { label: 'To Book', tone: 'warning' },
  BOOKED: { label: 'Booked', tone: 'info' },
  SHIPPED_ON_CHANNEL: { label: 'Booked', tone: 'info' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  DRAFT: { label: 'Draft', tone: 'warning' },
}

export type BookedBy = 'SOFTWARE' | 'PLATFORM'

/** Who booked the parcel: us (software) or the sales platform itself; `states` is the Fulfillment each one means. */
export const BOOKED_BY_META: Record<BookedBy, { label: string; tone: StatusTone; states: Fulfillment[] }> = {
  SOFTWARE: { label: 'Software', tone: 'info', states: ['BOOKED'] },
  PLATFORM: { label: 'Platform', tone: 'neutral', states: ['SHIPPED_ON_CHANNEL'] },
}

/** Null while nothing is booked. */
export const bookedByOf = (order: { fulfillment: Fulfillment }): BookedBy | null =>
  (Object.keys(BOOKED_BY_META) as BookedBy[]).find((key) => BOOKED_BY_META[key].states.includes(order.fulfillment)) ?? null

/** "ACKNOWLEDGED" / "in transit" → "Acknowledged" / "In Transit". */
export const titleCase = (value: string) => value.toLowerCase().replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

/** The API's error code: `data.extras.code`, falling back to `data.code`. */
export function apiErrorCode(error: unknown): string | undefined {
  const data = (error as { data?: { code?: string; extras?: { code?: string } } } | undefined)?.data
  return data?.extras?.code ?? data?.code
}

export const INCOTERM_META: Record<Incoterm, { title: string; description: string }> = {
  DDP: { title: 'DDP', description: 'We pay — added to rate' },
  DAP: { title: 'DAP', description: 'Customer pays on delivery' },
  DDU: { title: 'DDU', description: 'Customer pays duties' },
}

export const HANDOVER_META: Record<Handover, { title: string; description: string }> = {
  DROP_OFF: { title: 'Drop-off', description: 'We take it in' },
  PICKUP: { title: 'Pickup', description: 'Carrier collects' },
}

/** `CAD 36.90` */
export const money = (amount: number, currency = 'CAD') => `${currency} ${amount.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const amount = (value: number) => value.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** `3–5`, `2`, or null when the provider gave no transit time. */
export function transitDays({ minDays, maxDays }: Pick<Rate, 'minDays' | 'maxDays'>): string | null {
  if (minDays === null && maxDays === null) return null
  if (minDays === null || maxDays === null || minDays === maxDays) return String(minDays ?? maxDays)
  return `${minDays}–${maxDays}`
}

/** A yyyy-mm-dd day as `Thu, Nov 6`. */
export const shortDay = (day?: string | null) => (day && isValid(parseISO(day)) ? format(parseISO(day), 'EEE, MMM d') : '—')

/** `Oct 31, 10:42` */
/** Missing or unparseable timestamps show a dash; date-fns would throw `RangeError: Invalid time value` mid-render. */
export const shortDateTime = (iso?: string | null) => (iso && isValid(new Date(iso)) ? format(new Date(iso), 'MMM d, HH:mm') : '—')

/** An order's date in its market's zone (else the business's Pacific time), never the viewer's: `Jan 31, 18:44 PST`. */
export const orderDateTime = ({ orderDate, orderTimeZone }: { orderDate?: string | null; orderTimeZone?: string }) =>
  orderDate && isValid(new Date(orderDate)) ? formatInTimeZone(orderDate, orderTimeZone ?? 'America/Los_Angeles', 'MMM d, HH:mm zzz') : '—'

/** The lines of a price breakdown, in the order they are shown; total aside. */
export function breakdownLines(price: PriceBreakdown, incoterm?: Incoterm): { label: string; amount: number | string }[] {
  const lines: { label: string; amount: number | string }[] = []
  if (price.baseRate !== null) lines.push({ label: 'Base rate', amount: price.baseRate })
  price.surcharges.forEach((surcharge) => lines.push({ label: surcharge.label, amount: surcharge.amount }))
  const dutiesLabel = incoterm ? `Duties (${incoterm})` : 'Duties'
  if (price.duties !== null) lines.push({ label: dutiesLabel, amount: price.duties })
  else if (price.dutiesNote) lines.push({ label: dutiesLabel, amount: price.dutiesNote })
  if (price.taxes !== null) lines.push({ label: 'Taxes', amount: price.taxes })
  return lines
}

/** An internal SKU with the units one channel unit uses, e.g. "BDR-HANGER-20PACKCAN ×3". */
export const skuQty = ({ sku, quantity }: { sku: string; quantity: number }) => `${sku} ×${quantity}`
