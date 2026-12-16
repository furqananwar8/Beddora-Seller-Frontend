import type { TagType } from '@/services/api/baseApi'

/**
 * Every realtime topic the app listens to, and which cached API data goes stale
 * when one of its events arrives. A new event family is one line here; the
 * provider subscribes and invalidates, screens refetch on their own.
 */
export const REALTIME_TOPICS: Record<string, TagType[]> = {
  notification: ['Notifications'],
  /** Inventory sync toasts; SyncEventListener refetches by event kind. */
  'inventory.sync': [],
  /** A background report export is ready (or failed); `useReportExport` downloads it. */
  export: [],
  /** Settlement figures changed (fee/ad sync, COGS); `useSettlementTileStream` re-streams its cards. */
  'profit.settlement': [],
  /** Product managers or their SKUs changed; `usePmDashboardStream` re-streams the PM dashboard. */
  'profit.pm-dashboard': [],
  /** A background booking finished (or failed); `useBookingJob` toasts it and hands over the shipment. */
  'shipping.booking': ['ShippingShipments', 'ShippingChannelOrders'],
  /** The FBM Dashboard's numbers moved (any user's booking, a void, tracking): it re-reads, so the cards update by themselves. */
  /** A Manual Orders import moved to its next step (or failed): every open screen re-reads it, so leaving and coming back shows the same step. Created orders refresh the Orders list. */
  'shipping.manual-orders': ['ShippingManualOrderImports', 'ShippingChannelOrders'],
  /** Scanned Handover: an order was claimed or released, a tracking scanned or cleared, a group made. Its screens and Shipping > Orders (where the tracking shows) re-read. */
  'shipping.scan-handover': ['ScanHandoverReady', 'ScanHandoverGroups', 'ShippingChannelOrders', 'ShippingShipments'],
  'shipping.overview': ['ShippingShipments', 'ShippingChannelOrders'],
  /** SKU bindings were saved: the bulk booking screen re-reads its orders so "SKU not mapped" clears itself. */
  'inventory.sku-mapping': ['ShippingChannelOrders', 'ShippingManualOrderImports'],
  /** A saved address, warehouse or the company name / phone changed (one event, whatever the field): ship-from options re-read, so a screen's "can't ship from here yet" clears itself. */
  'shipping.ship-from': ['ShipFromAddresses', 'Warehouses', 'CompanyDetails'],
  'finance.partner': ['FinancePartners', 'ProcurementPriceAnalysis'],
  'finance.bank-profile': ['FinanceBankProfiles'],
  'finance.cost-center': ['FinanceCostCenters'],
  'finance.payment-request': ['FinanceRequests', 'ProcurementPurchaseOrders'],
  'finance.payment-process': ['FinanceProcess', 'FinanceRequests', 'ProcurementPurchaseOrders', 'ProcurementPurchaseInvoices'],
  'procurement.product': ['ProcurementProducts', 'ProcurementPriceAnalysis'],
  /** An Excel product import's progress arrives every half second; `ProductImportEventListener` patches the cache itself instead of refetching. */
  'procurement.product-import': [],
  /** A PO import's progress arrives every half second; `PoImportEventListener` patches the cache itself. The POs it writes refresh the list through `procurement.purchase-order`. */
  'procurement.po-import': [],
  'procurement.purchase-order': ['ProcurementPurchaseOrders'],
  'procurement.purchase-invoice': ['ProcurementPurchaseInvoices'],
  'procurement.packaging-list': ['ProcurementPackagingLists', 'ProcurementPurchaseOrders', 'ProcurementContainers', 'ProcurementPurchaseInvoices'],
  'procurement.container': ['ProcurementContainers', 'ProcurementPackagingLists', 'ProcurementPurchaseOrders'],
  /** Per-file progress, completion and failure of a container's document uploads (addressed to the uploader); `ContainerUploadEventListener` folds them into the upload list. */
  'procurement.container-upload': [],
  /** The signed-in user's profile picture upload (progress, done, failed), addressed to them only; `ProfileEventListener` shows it. */
  'user.profile': [],
  'procurement.price-analysis': ['ProcurementPriceAnalysis'],
  /** Email sent / failed / queued: only the four accounts that may open System > Email receive it. `useEmailLive` patches the cache itself instead of refetching. */
  'system.email': [],
  /** Background jobs and queues (System > Jobs & Redis): `useJobsLive` patches the cache itself, same accounts as Email. */
  'system.jobs': [],
  /** Redis health, logins, scan locks, tokens and traffic: `useRedisLive` patches the cache itself. */
  'system.redis': [],
  /** Live view: screen changes and activity lines of the person being watched, sent only to the watcher; `LiveViewScreen` applies them itself. */
  'system.live-view': [],
  /** A scan session's counts or status changed (one event per matched batch); `SessionDetailScreen` refetches only its own session. */
  'barcode.scan-session': [],
  /** A scan flag was raised, resolved or reopened: open session screens and the flags tab re-read their flag data. */
  'barcode.scan-flag': ['ScanFlags'],
  /** Per-file progress, completion and failure of a scan flag's file uploads (addressed to the uploader); `useFlagUploads` folds them into its list. */
  'barcode.scan-flag-upload': [],
  /** Any stock movement (adjustment, scan, allocation, receipt): the planner, internal inventory and adjustments re-read. */
  'inventory.stock': ['Inventory', 'InventoryAdjustments', 'InboundShipments'],
  /** Thrive 3PL stats (only people who may open the screen receive them): each API attempt, the month's numbers and the job table; `useThreePlLive` patches its state itself. A state change also re-reads, and so does a reconnect. */
  'threepl.call': [],
  'threepl.budget': [],
  'threepl.jobs': [],
  'threepl.state': ['ThreePlStats'],
}

export interface RealtimeMessage<T = Record<string, unknown>> {
  id: string
  topic: string
  type: string
  data: T
  ts: string
  v: 1
}
