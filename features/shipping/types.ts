import type { SavedShipFromAddress } from '@/features/inventory/shipments/types'

/**
 * Shipping (parcel carriers) types, mirroring the backend's API contract v1
 * (`bbeddora/docs/shipping-carriers/api-contract.md`). Keep the two in step.
 */

export type ProviderId = 'stallion' | 'shippo' | 'uniuni' | 'fedex'
export type Incoterm = 'DDP' | 'DAP' | 'DDU'
export type TransportMode = 'GROUND' | 'AIR'
export type Handover = 'DROP_OFF' | 'PICKUP'
export type LabelFormat = 'pdf_4x6' | 'zpl_4x6' | 'pdf_letter'
export type DocumentType = 'label' | 'commercial_invoice'
export type CustomsCurrency = 'CAD' | 'USD'
export type DimensionUnit = 'CM' | 'IN'
export type WeightUnit = 'KG' | 'LB'

export type ParcelStatus =
  | 'BOOKING'
  | 'FAILED'
  | 'LABEL_CREATED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'EXCEPTION'
  | 'DELIVERED'
  | 'RETURNED'
  | 'VOID_PENDING'
  | 'VOIDED'
  | 'CARRIER_LOST'

export interface ShipAddress {
  name: string
  company?: string | null
  /** E.164, e.g. "+17165550199". */
  phone: string
  email?: string | null
  address1: string
  address2?: string | null
  city: string
  /** ISO 3166-2 suffix ("ON", "NY"). */
  province: string
  postalCode: string
  /** ISO alpha-2. */
  country: string
  residential: boolean
}

export interface ParcelPackage {
  length: number
  width: number
  height: number
  dimensionUnit: DimensionUnit
  weight: number
  weightUnit: WeightUnit
}

export interface CustomsLine {
  productId?: number | null
  sku?: string | null
  description: string
  quantity: number
  unitValue: number
  currency: CustomsCurrency
  /** Required cross-border (10 digits into the US); may be null domestically. */
  hsCode: string | null
  originCountry: string | null
  /** In the package's weight unit. */
  unitWeight?: number | null
}

export interface ShipmentRequest {
  /** A row of /inventory/addresses. */
  /** "address:5" (Settings › Addresses) or "warehouse:3" (Settings › Warehouses). */
  shipFrom: string
  to: ShipAddress
  packages: ParcelPackage[]
  /** Required (≥ 1) when the from-country differs from the to-country. */
  items: CustomsLine[]
  incoterm: Incoterm
  handover: Handover
  /** yyyy-mm-dd, required for a pickup. */
  pickupDate?: string | null
  signature: boolean
  /** CAD. */
  insuranceAmount?: number | null
  reference?: string | null
  providers?: ProviderId[]
}

/* ─────────────── Ship from ─────────────── */

/** A place to ship from: a saved address or a warehouse (which ships under the company's name and phone). */
export interface ShipFromOption extends SavedShipFromAddress {
  /** "<kind>:<id>". */
  id: string
  kind: 'address' | 'warehouse'
  /** What carriers need that the place lacks, and where to add it; such a place can't be quoted. */
  missing: string[]
  /** The same gaps as fields the screen can fill in place. */
  fix: ShipFromFix[]
}

/** A ship-from detail carriers need: the company's name or phone (Settings › Company), or a warehouse's postal code. */
export type ShipFromFix = 'companyName' | 'companyPhone' | 'postalCode'

/** An HS code we ship under, for the customs lines' dropdown. */
export interface HsCodeOption {
  /** 10 digits. */
  code: string
  label: string
}

/* ─────────────── Config & products ─────────────── */

export interface LabelFormatOption {
  id: LabelFormat
  label: string
  description: string
}

export interface ProviderInfo {
  id: ProviderId
  label: string
  enabled: boolean
  disabledReason?: string
  sandbox: boolean
  labelFormats: LabelFormatOption[]
  capabilities: { pickup: boolean; dropOff: boolean; incoterms: Incoterm[]; commercialInvoice: boolean }
}

export interface ShippingConfig {
  providers: ProviderInfo[]
}

export interface ShippingProduct {
  id: number
  sku: string | null
  name: string
  variantName: string | null
  upc: string | null
  platform: 'ECOMMERCE' | 'RETAIL' | 'CONSTRUCTION'
  hasPhoto: boolean
  /** Per unit, kg. */
  weight: number | null
  weightUnit: 'KG'
  length: number | null
  width: number | null
  height: number | null
  dimensionUnit: 'CM'
  description: string | null
  categoryName: string | null
  /** The product's own HS code, else the last booked for it, else its category's default; null when none applies (the user picks one). */
  hsCode: string | null
  originCountry: string | null
  unitValue: number | null
  currency: CustomsCurrency | null
}

/* ─────────────── Rates (SSE) ─────────────── */

export type RateTag = 'CHEAPEST' | 'FASTEST' | 'BEST_VALUE'

export interface Rate {
  /** Opaque, unique within the quote. */
  rateId: string
  provider: ProviderId
  providerLabel: string
  carrier: string
  serviceName: string
  total: number
  currency: 'CAD'
  baseRate: number | null
  surcharges: { label: string; amount: number }[]
  taxes: number | null
  /** Included duties (DDP) when the provider quotes them. */
  duties: number | null
  /** e.g. "Billed after delivery". */
  dutiesNote: string | null
  minDays: number | null
  maxDays: number | null
  /** yyyy-mm-dd */
  estimatedDelivery: string | null
  /** Ground or air, read from the service's name; null when it doesn't say. */
  mode?: TransportMode | null
  tags: RateTag[]
}

export type ProviderStreamStatus = 'loading' | 'done' | 'error' | 'skipped'

export interface ProviderEvent {
  provider: ProviderId
  providerLabel: string
  status: ProviderStreamStatus
  count?: number
  message?: string
}

export interface UnavailableService {
  provider: ProviderId
  providerLabel: string
  service?: string
  reason: string
}

/** The events of `POST /shipping/rates`, by name. */
export interface RateStreamEvents {
  quote: { quoteId: string; expiresAt: string }
  provider: ProviderEvent
  rate: Rate
  unavailable: UnavailableService
  done: { quoteId: string; count: number }
}

/* ─────────────── Shipments ─────────────── */

export interface BookShipmentBody {
  quoteId: string
  rateId: string
  labelFormat: LabelFormat
  /** Booking a channel order: it is marked shipped on the channel afterwards. */
  order?: ChannelOrderRef
  /** A manual shipment: the platform and marketplace it is for (nothing is updated on the channel). */
  channel?: ShipmentChannelRef
  /** The order's unit numbers this booking covers (default: every unit still free). */
  units?: number[]
  /** Bookings that belong together (labels bought per unit) share a group. */
  bookingGroupId?: string
}

/** The platform and marketplace a shipment is for. */
export interface ShipmentChannelRef {
  channel: PlatformId
  market: 'us' | 'ca'
}

export interface ParcelShipmentListItem {
  id: number
  /** "SHP-000184" */
  bookingNo: string
  reference: string | null
  /** From a channel order, or created by hand in Create shipment. */
  source: 'CHANNEL' | 'MANUAL'
  /** The platform and marketplace (a manual shipment records the one it is for). */
  channel: { channel: PlatformId; market: string | null } | null
  provider: ProviderId
  providerLabel: string
  carrier: string
  serviceName: string
  trackingNumber: string | null
  status: ParcelStatus
  /** Title Case, ready to show ("Exception - Customs Hold"). */
  statusLabel: string
  /** Voiding is offered (label not scanned yet). */
  canCancel: boolean
  /** Set while LABEL_CREATED. */
  notScannedDays: number | null
  recipient: { name: string; city: string; province: string; country: string }
  total: number
  currency: 'CAD'
  createdAt: string
}

export interface TrackingEvent {
  status: ParcelStatus
  statusLabel: string
  description: string
  location: string | null
  occurredAt: string
}

export type PriceBreakdown = Pick<Rate, 'baseRate' | 'surcharges' | 'taxes' | 'duties' | 'dutiesNote'>

export interface ParcelShipmentDto extends ParcelShipmentListItem {
  trackingUrl: string | null
  from: ShipAddress & { label: string }
  to: ShipAddress
  packages: ParcelPackage[]
  items: CustomsLine[]
  incoterm: Incoterm
  handover: Handover
  pickupDate: string | null
  signature: boolean
  insuranceAmount: number | null
  labelFormat: LabelFormat
  /** What can be downloaded. */
  documents: DocumentType[]
  priceBreakdown: PriceBreakdown
  canCancel: boolean
  createdBy: { id: number; name: string } | null
  lastEventAt: string | null
  lastCheckedAt: string | null
  lastSource: 'webhook' | 'poll' | null
  nextPollAt: string | null
  /** Newest first. */
  events: TrackingEvent[]
  /** The channel order this parcel ships, and whether it was marked shipped there. */
  /** Platform and marketplace, whether booked from an order or created manually. */
  channel: { channel: PlatformId; market: string | null } | null
  channelOrder: (ChannelOrderRef & { sync: ChannelSync; syncMessage: string | null; syncedAt: string | null }) | null
}

export interface ShipmentListParams {
  page: number
  limit: number
  search?: string
  providers?: ProviderId[]
  statuses?: ParcelStatus[]
  /** yyyy-mm-dd, on createdAt. */
  from?: string
  to?: string
}

export interface ShipmentSummary {
  inTransit: number
  notScanned: number
  /** LABEL_CREATED older than 5 days. */
  notScannedStale: number
  exceptions: number
  spendThisMonth: number
  currency: 'CAD'
}

/* ─────────────── Channel orders ─────────────── */

/** Sales channels with an order feed: their orders are listed and booked in Shipping. */
export const CHANNEL_IDS = ['walmart', 'amazon', 'temu', 'shopify', 'wayfair', 'bestbuy', 'walmart_retail', 'faire', 'shein'] as const
export type ChannelId = (typeof CHANNEL_IDS)[number]
/** Platforms a manual shipment can be recorded for besides the connected channels (no order feed behind them). */
export type ManualPlatformId = 'walmart_retail' | 'tiktok'
export type PlatformId = ChannelId | ManualPlatformId
/** Marking the order shipped on its channel after booking; SKIPPED while SHIPPING_ENV=sandbox. */
export type ChannelSync = 'PENDING' | 'SENT' | 'SKIPPED' | 'FAILED'
/** NOT_READY: the channel hasn't released the order for shipping yet (payment pending). */
/** `DRAFT`: a manual shipment saved unfinished (never a channel order). */
export type Fulfillment = 'NOT_READY' | 'TO_BOOK' | 'BOOKED' | 'SHIPPED_ON_CHANNEL' | 'CANCELLED' | 'DRAFT'

export interface ChannelOrderRef {
  channel: ChannelId
  market: string
  orderId: string
}

export interface ChannelInfo {
  id: ChannelId
  label: string
  connected: boolean
  markets: { id: string; label: string; country: string }[]
}

/** An internal SKU with the units one channel unit uses. */
export interface SkuQuantity {
  sku: string
  quantity: number
}

export interface ChannelOrderLine {
  lineNumber: string
  sku: string
  productName: string
  quantity: number
  /** What the customer paid per unit, before tax. */
  unitPrice: number | null
  currency: string | null
  /** Tax on the line's full quantity; null when the channel doesn't report it. */
  tax: number | null
  /** The channel's wording. */
  status: string
  /** Internal SKUs this channel SKU is mapped to; empty when it isn't mapped. Absent on manual shipments. */
  mappedSkus?: SkuQuantity[]
  /** The internal SKUs scanned out of that mapping for this order (the scanner picked one of several); empty otherwise. */
  scannedSkus?: SkuQuantity[]
  /** When the mapping above was captured (scanning closed); null until then. */
  mappingCapturedAt?: string | null
  /** Earlier SKUs of this line, oldest first: the seller changed the SKU on the channel while the order was still to book. */
  skuHistory?: LineSkuChange[]
}

export interface LineSkuChange {
  lineNumber: string
  fromSku: string
  toSku: string
  changedAt: string
  /** Who asked and who approved, when it came from a SKU change request; null when the channel changed it. */
  request: { reason: string; requestedBy: string | null; approvedBy: string | null } | null
}

/** What an order's total is made of. Discounts are negative; tax is null when the channel doesn't report it. */
export interface ChannelOrderAmounts {
  items: number
  shipping: number
  discount: number
  tax: number | null
}

/** Tracking the channel itself knows (orders shipped directly on the channel). */
export interface ChannelTracking {
  carrier: string | null
  /** The carrier's service, e.g. "Intelcom Standard". */
  service?: string | null
  trackingNumber: string
  trackingUrl: string | null
  shippedAt: string | null
  /** The channel's package status, e.g. "SHIPPED"; on the order's own read, the carrier's latest status. */
  status?: string | null
  /** The carrier's latest status ("In Transit"), kept current by the server's tracking poll. */
  carrierStatus?: string | null
  /** Carrier scans, newest first: only on the order's own read (GET one channel order). */
  events?: TrackingEvent[]
  /** The provider that read the scans. */
  trackedBy?: string | null
  /** Why there are no scans, when there are none. */
  trackingNote?: string | null
}

export interface ChannelOrderBooking {
  id: number
  bookingNo: string
  provider: ProviderId
  providerLabel: string
  carrier: string
  serviceName: string
  trackingNumber: string | null
  trackingUrl: string | null
  status: ParcelStatus
  statusLabel: string
  channelSync: ChannelSync | null
  channelSyncMessage: string | null
  /** The newest carrier scan we have stored, or null before the first one. */
  latestEvent: TrackingEvent | null
}

export interface ChannelOrderListItem extends ChannelOrderRef {
  /** The carrier the order was placed with (from its slip); shown until a booking or the channel's own shipment replaces it. */
  carrier?: string | null
  channelLabel: string
  marketLabel: string
  /** ISO country of the market, for its flag. */
  marketCountry: string | null
  customerOrderId: string | null
  orderDate: string
  /** The zone the order date is shown in (the channel market's); absent on shipments entered by hand. */
  orderTimeZone?: string
  /** The channel's wording, e.g. "Acknowledged". */
  channelStatus: string
  fulfillment: Fulfillment
  lines: ChannelOrderLine[]
  amounts: ChannelOrderAmounts
  total: number
  currency: string
  tracking: ChannelTracking[]
  bookingId: number | null
  booking: ChannelOrderBooking | null
  /** Units of the order (non-cancelled quantity) and how many active bookings cover. */
  unitsTotal: number
  unitsBooked: number
  /** Active parcels on the order: more than one means Get label asks which. */
  liveBookingCount: number
  /** The Status column; null for shipments created by hand. Fulfillment is separate. */
  shipStatus: ShipStatus | null
  scan?: OrderScan
}

export type ScanFilter = 'NOT_SCANNED' | 'IN_PROGRESS' | 'SCANNED' | 'SHORT' | 'RETURNED'

export type OutScanState = 'NOT_SCANNED' | 'IN_PROGRESS' | 'SCANNED' | 'SHORT'

export interface OrderScan {
  out: { state: OutScanState; sessionId: number | null; scanned: number; expected: number; at: string | null; discardedSessionId: number | null }
  returns: Array<{ sessionId: number; scanned: number; expected: number; at: string | null }>
}

export type ShipStatusCode = 'NONE' | 'PARTIAL' | 'SHIPPED'

export interface ShipStatus {
  code: ShipStatusCode
  /** "2 / 3 booked", "SHIPPED" (scan-out complete); null when nothing has shipped. */
  label: string | null
}

/** One unit of an order (units are numbered 1..N over its lines) and the booking that covers it, if any. */
export interface OrderUnitDto {
  unitNo: number
  lineNumber: string
  sku: string
  booking: { id: number; bookingNo: string; carrier: string; serviceName: string; bookedAt: string } | null
}

/** One booking attempt on an order, for Order History (failed and voided ones included). */
export interface OrderBookingHistoryItem {
  id: number
  bookingNo: string
  bookingGroupId: string | null
  status: ParcelStatus
  statusLabel: string
  /** Covers its units now; a failed or voided booking no longer does. */
  live: boolean
  provider: ProviderId
  providerLabel: string
  carrier: string
  serviceName: string
  trackingNumber: string | null
  trackingUrl: string | null
  unitNos: number[]
  /** Made before orders were booked by unit: covers the whole order. */
  wholeOrder: boolean
  total: number
  currency: string
  failureReason: string | null
  createdAt: string
  createdBy: { id: number; name: string } | null
  canCancel: boolean
  hasLabel: boolean
  channelSync: ChannelSync | null
}

/** Where a row of the orders list came from: a sales channel, or a shipment created by hand (Create shipment). */
export type OrderOrigin = 'CHANNEL' | 'MANUAL'

/** A shipment created by hand, listed with the orders: no channel order behind it (its "order" is the booking number), so no amounts, details or scanning. */
export interface ManualOrderListItem extends Omit<ChannelOrderListItem, 'channel'> {
  origin: 'MANUAL'
  /** The platform it was created for, or "manual" when none was picked. */
  channel: PlatformId | 'manual'
  /** The saved draft behind a DRAFT row (Resume, Delete draft); null once it is a booking. */
  draftId: number | null
}

export type OrderListItem = (ChannelOrderListItem & { origin: 'CHANNEL' }) | ManualOrderListItem

export interface ChannelOrderListParams {
  page: number
  limit: number
  search?: string
  channels?: ChannelId[]
  /** Marketplace countries: "CA", "US", "MX". */
  countries?: string[]
  states?: Fulfillment[]
  /** Scan status: where the order stands in its scan sessions (Returned = a return was scanned in). */
  scan?: ScanFilter[]
  /** Channel orders, shipments created by hand, or both (default). */
  origin?: OrderOrigin | 'ALL'
  /** yyyy-mm-dd, on the order date. */
  from?: string
  to?: string
}

export interface ChannelOrderDetailLine {
  lineNumber: string
  sku: string
  productName: string
  quantity: number
  /** Sale price per product unit on the order: the default customs value. */
  unitPrice: number | null
  currency: string | null
  /** Null when the SKU isn't mapped to one of our products. */
  product: ShippingProduct | null
  /** Product units in one ordered item (bundles); units = quantity × unitsPerItem. */
  unitsPerItem: number
}

export interface ChannelOrderDetail {
  order: ChannelOrderListItem
  shipTo: ShipAddress | null
  /** Why the ship-to address couldn't be read. */
  shipToError: string | null
  /** A bundle SKU yields several entries with the same lineNumber. */
  lines: ChannelOrderDetailLine[]
  /** The order's units, in booking order; booked ones carry their booking. */
  units: OrderUnitDto[]
}

/** A booking running (or finished) in the background; its state lives on the server, so a refreshed page finds it. */
export interface BookingJobDto {
  key: string
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED'
  order: ChannelOrderRef | null
  /** The order's unit numbers this booking covers, and its booking group. */
  units: number[] | null
  bookingGroupId: string | null
  shipmentId: number | null
  bookingNo: string | null
  trackingNumber: string | null
  error: { message: string; status: number; code: string | null } | null
  startedAt: string
  finishedAt: string | null
}

/** An unfinished manual shipment saved to continue later (always source MANUAL; never linked to an order). */
export interface ShipmentDraftSummary {
  id: number
  /** "DRAFT-000012" */
  draftNo: string
  source: 'MANUAL'
  channel: { channel: PlatformId; market: string | null } | null
  reference: string | null
  recipient: { name: string | null; city: string | null; province: string | null; country: string | null }
  createdBy: { id: number; name: string } | null
  createdAt: string
  updatedAt: string
}

/** A draft with the form it holds. */
export interface ShipmentDraftDto extends ShipmentDraftSummary {
  values: Record<string, unknown>
}

/* ─────────────── Orders overview ─────────────── */

/** `GET /shipping/channel-orders/overview`: the numbers behind Shipping › Orders › Overview. */
/** Who fulfilled an order: our app booked its label, the channel's carrier shipped it, or it has not shipped yet. */
export type OrderSource = 'APP' | 'CHANNEL' | 'PENDING'
export type SalesCurrency = 'CAD' | 'USD' | 'NATIVE'

export interface OverviewOrder {
  channel: ChannelId
  channelLabel: string
  market: string
  marketLabel: string
  country: string
  orderId: string
  customerOrderId: string | null
  orderDate: string
  source: OrderSource
  fulfillment: Fulfillment
  currency: string
  items: number
  shipping: number
  tax: number | null
  discount: number
  total: number
  /** What our label cost, only for orders booked here (CAD). */
  labelCost: number | null
}

export interface OrdersOverview {
  salesCurrency: SalesCurrency
  /** Sales of every channel order in the window, whoever shipped it. Converted values are null when no rate is stored (or NATIVE). */
  sales: {
    orders: number
    total: number | null
    byCountry: Array<{ country: string; currency: string; orders: number; native: number; converted: number | null }>
    bySource: Record<OrderSource, { orders: number; total: number | null }>
    truncated: boolean
  }
  /** The newest orders of the window and who shipped them. */
  orders: OverviewOrder[]
  currency: 'CAD'
  /** yyyy-mm-dd: the window the figures cover. */
  from: string
  to: string
  /** Channel orders by fulfillment state; DRAFT counts the saved manual drafts. */
  fulfillment: Record<Fulfillment, number>
  /** Parcels booked in the window, by carrier status. */
  parcels: { labelCreated: number; inTransit: number; outForDelivery: number; exception: number; delivered: number; returned: number }
  /** What needs a person now, whatever the window. */
  attention: { channelSyncFailed: number; exceptions: number; drafts: number }
  spend: { total: number; parcels: number; byCarrier: Array<{ provider: ProviderId; label: string; parcels: number; total: number }> }
  /** Parcels booked per day, by channel ("manual" for shipments created by hand). */
  perDay: Array<{ day: string; counts: Record<string, number> }>
  byMarket: Array<{ channel: ChannelId; channelLabel: string; market: string; marketLabel: string; country: string; orders: number }>
}

export interface OrdersOverviewParams {
  currency?: SalesCurrency
  channels?: ChannelId[]
  countries?: string[]
  from?: string
  to?: string
}
