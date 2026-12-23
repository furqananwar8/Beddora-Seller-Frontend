import { baseApi } from './baseApi'
import type { PoApproval, ProductPlatform } from './procurement.api'
import { csv } from './queryParams'

/* ─────────────── Shared ─────────────── */

export interface Page<T> {
  success: boolean
  data: T[]
  totalRecords: number
  page: number
  limit: number
  totalPages: number
}

export interface Envelope<T> {
  success: boolean
  data: T
}

export const unwrap = <T,>(response: Envelope<T>): T => response.data

export interface PageParams {
  page: number
  limit: number
  search?: string
}

export interface UserRef {
  id: number
  name: string | null
}

export interface FinanceDocument {
  id: string
  originalName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
  uploadedBy: UserRef
}

/* ─────────────── Partners ─────────────── */

export type PartnerType = 'VENDOR' | 'SUPPLIER' | 'CUSTOMER'

export interface PartnerListItem {
  id: number
  /** The number people see and quote (`SP-0001`); `id` stays internal. */
  code: string
  name: string
  type: PartnerType
  contactName: string | null
  country: string | null
  province: string | null
  city: string | null
  currency: string
  email: string | null
  paymentMethod: string | null
  lastPaidAt: string | null
  createdBy: UserRef
}

export interface PartnerListParams extends PageParams {
  type?: PartnerType
}

export interface PartnerOption {
  id: number
  name: string
  type: PartnerType
  /** Default point of contact, prefilled wherever the partner is picked. */
  contactName: string | null
  country: string | null
  province?: string | null
  city?: string | null
  postalCode?: string | null
  address?: string | null
  currency: string
  /** Days after the invoice date the partner is paid; a request's due date starts from it. */
  paymentTermDays: number | null
  paymentMethod: string | null
  /** The method requests are paid to (the latest one), shown once the partner is picked. */
  paymentDetails: Omit<PaymentMethod, 'documents'> | null
}

export interface PaymentMethod {
  id: number
  type: 'BANK' | 'CARD_LINK'
  label: string
  swiftCode: string | null
  routingNo: string | null
  accountHolder: string | null
  paymentLink: string | null
  createdAt: string
  documents: FinanceDocument[]
}

/** A company bank account payments are made from. */
export interface BankProfile extends PaymentMethod {
  name: string
  currency: string
  creditCardName: string | null
  createdBy: { id: number; name: string | null }
}

export interface BankProfileListParams {
  page: number
  limit: number
  search?: string
}

export interface PartnerDetail {
  id: number
  code: string
  name: string
  type: PartnerType
  contactName: string | null
  email: string | null
  phone: string | null
  country: string | null
  province: string | null
  city: string | null
  postalCode: string | null
  /** Street line. */
  address: string | null
  currency: string
  paymentTermDays: number | null
  /** True for the anonymous account: it may change the type and currency of a saved partner. */
  canEditFixedFields?: boolean
  createdAt: string
  createdBy: UserRef
  updatedBy: UserRef | null
  paymentMethods: PaymentMethod[]
  documents: FinanceDocument[]
}

/* ─────────────── Partner aging ─────────────── */

export type AgingGroup = 'upcoming' | 'overdue'

export interface AgingBucket {
  key: string
  label: string
  group: AgingGroup
}

export interface AgingCell {
  amount: number
  count: number
}

export interface AgingEntry {
  id: number
  requestNo: string
  reference: string
  status: RequestStatus
  invoiceDate: string
  dueDate: string
  /** 0 is due today, negative is overdue. */
  daysToDue: number
  bucket: string
  amount: number
  paid: number
  outstanding: number
}

export interface AgingRow {
  partner: { id: number; name: string; type: PartnerType }
  currency: string
  cells: Record<string, AgingCell>
  total: number
  entries: AgingEntry[]
}

/** Open payments per partner and currency, by how far they are from (or past) their due date. */
export interface PartnerAgingReport {
  asOf: string
  /** The columns in display order, as the server buckets them. */
  buckets: AgingBucket[]
  rows: AgingRow[]
  /** Column totals, one line per currency. */
  totals: Array<{ currency: string; cells: Record<string, AgingCell>; total: number }>
}

export interface PartnerAgingParams {
  /** YYYY-MM-DD invoice dates; either end may be left out. */
  from?: string
  to?: string
  currencies?: string[]
}

/* ─────────────── General ledger ─────────────── */

export interface LedgerLine {
  date: string
  voucher: string
  detail: string
  debit: number
  credit: number
  /** Positive is owed to the supplier (Cr), negative is overpaid (Dr). */
  balance: number
}

export interface CurrencyLedger {
  currency: string
  opening: number
  lines: LedgerLine[]
  totalDebit: number
  totalCredit: number
  closing: number
}

export interface GeneralLedger {
  partner: { id: number; name: string; type: PartnerType }
  ledgers: CurrencyLedger[]
}

export interface GeneralLedgerParams {
  partnerId: number
  /** YYYY-MM-DD; either end may be left out. */
  from?: string
  to?: string
}

/* ─────────────── Cashflow planning ─────────────── */

export type CashflowGrouping = 'day' | 'week' | 'month'

/** One column: a day, a week (Monday to Sunday) or a month, clipped to the range. */
export interface CashflowPeriod {
  key: string
  label: string
  start: string
  end: string
}

/** How a set of requests stands: every one paid in full, none, or some of each. */
export type CashflowPaymentState = 'PAID' | 'UNPAID' | 'PARTLY_PAID'

/** One approved payment request, under its due date. */
export interface CashflowRow {
  requestId: number
  requestNo: string
  /** Invoice number, or the PO number of a purchase-order request. */
  invoiceRef: string
  partner: { id: number; name: string }
  currency: string
  /** YYYY-MM-DD; the invoice date when the request has no due date. */
  dueDate: string
  /** The period column it falls in. */
  period: string
  amount: number
  paidAmount: number
  /** Paid in full (or settled); otherwise money is still owed. */
  paid: boolean
}

/** A footer cell: one currency's requests in one period, summed, and how they stand. */
export interface CashflowTotalCell {
  amount: number
  count: number
  paidCount: number
  state: CashflowPaymentState
}

export interface CashflowReport {
  from: string
  to: string
  groupBy: CashflowGrouping
  periods: CashflowPeriod[]
  rows: CashflowRow[]
  /** One footer line per currency. */
  totals: Array<{ currency: string; cells: Record<string, CashflowTotalCell>; total: CashflowTotalCell }>
}

export interface CashflowParams {
  /** YYYY-MM-DD, at most two months apart. */
  from: string
  to: string
  groupBy: CashflowGrouping
  currencies?: string[]
  /** Paid in full, or still owing; left out, both. */
  payment?: CashflowPaymentFilter
}

export type CashflowPaymentFilter = 'PAID' | 'UNPAID'

/* ─────────────── Payment requests ─────────────── */

export type RequestStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'

/** An existing live request for the same partner and invoice, with what has been paid against it. */
/** The invoice number is one of our purchase invoices: whether it can be paid now (null when it cannot be told apart). */
export interface PurchaseInvoiceForPayment {
  id: number
  invoiceRef: string
  invoiceNo: string
  status: string
  currency: string
  amount: number
  /** The invoice's destination; a request paying it ships there too. */
  marketplaceId: number | null
  /** The PO the invoice was raised from; its earlier payments are shown on the form. */
  purchaseOrder: PoRef | null
  /** The PO's price and what is left of it after every request on it, advances and invoices alike. */
  poBalance: { amount: number; leftToRequest: number } | null
  /** The brand of that PO. */
  platform: ProductPlatform | null
  /** Not yet asked for by pending or approved requests: the most this request may ask for. */
  leftToRequest: number
  /** Why a payment request cannot pay it now; null when it can. */
  blockedReason: string | null
}

/** The files behind a request, grouped by what they belong to. */
export interface RequestSourceDocuments {
  purchaseOrder: { id: number; poNo: string; documents: FinanceDocument[] } | null
  purchaseInvoice: { id: number; invoiceRef: string; documents: FinanceDocument[] } | null
  /** Our own PDF of the document being paid (the purchase order's or the purchase invoice's). */
  pdf: { type: 'PURCHASE_ORDER' | 'PURCHASE_INVOICE'; id: number; label: string } | null
}

export interface RequestSourceQuery {
  purchaseOrderId?: number
  purchaseInvoiceId?: number
  /** True when the request pays the PO itself (so the PO's PDF is offered). */
  forPurchaseOrder?: boolean
  excludeId?: number
}

export const requestSourcePdfPath = ({ type, id }: { type: string; id: number }): string => `/finance/payment-requests/source-pdf?type=${type}&id=${id}`

/** An earlier request paying a purchase order, directly or through one of its invoices. */
export interface PurchaseOrderPayment {
  id: number
  referenceType: ReferenceType
  invoiceNo: string | null
  status: RequestStatus
  currency: string
  amount: number
  paidAmount: number
  paymentStatus: DocStatus | null
  createdAt: string
}

/** An L4 cost center, the level expenses are booked to. */
export interface CostCenterOption {
  id: number
  code: string
  name: string
  /** L1 › L2 › L3 › L4 names. */
  path: string
}

export interface DuplicateInvoice {
  id: number
  status: RequestStatus
  currency: string
  amount: number
  paidAmount: number
  remaining: number
}

/** What a request pays against. */
export type ReferenceType = 'INVOICE' | 'PURCHASE_ORDER' | 'SHIPMENT' | 'SAMPLE'

/** Which program a shipment goes through: Amazon FBA or Walmart WFS. A shipment request pays one channel only. */
export type ShipmentChannel = 'AMAZON_FBA' | 'WALMART_WFS'

/** One of a carrier's shipments, as a shipment request picks and shows it. */
export interface CarrierShipment {
  id: number
  /** SHP-0042 */
  reference: string
  name: string
  marketplace: string
  status: string
  shippedAt: string | null
  channel: ShipmentChannel
}

export interface PoRef {
  id: number
  poNo: string
}

/** `Invoice INV-1` or `Purchase order PO-1043`, as the API formats it. */
export interface PaymentReference {
  label: 'Invoice' | 'Purchase order'
  value: string
  /** The PO it names (null for an invoice reference): lets a screen link to it. */
  purchaseOrderId?: number | null
}

/** One chargeable sample of a supplier, as a sample request ticks and shows it. */
export interface PayableSample {
  id: number
  product: { id: number; sku: string | null; name: string }
  /** The supplier as a payment request takes it as its partner. */
  supplier: { id: number; name: string; type: PartnerType; contactName: string | null; country: string | null; currency: string; paymentTermDays: number | null }
  currency: string
  units: number
  unitPrice: number
  amount: number
}

export interface PoTermsProgress {
  advancePercent: number
  balanceTerm: string
  balancePercent: number
  /** "10% Advance, 90% Against B/L on sight" */
  text: string
  advanceAmount: number
  balanceAmount: number
  advanceRequested: number
  advancePaid: number
  advanceRemaining: number
  balanceRequested: number
  balancePaid: number
  balanceRemaining: number
}

export interface PayablePurchaseOrder extends PoRef {
  /** The brand a request paying this PO is for. */
  platform: ProductPlatform
  currency: string
  destination: 'US' | 'CA'
  etd: string
  /** Older POs: the terms typed as text; null otherwise. */
  paymentTerms: string | null
  /** The PO's terms: advance and balance, what each comes to, and how much of each is requested, paid and still to request. */
  terms: PoTermsProgress
  units: number
  /** The PO's price and what further requests may still ask for, in its currency. */
  amount: number
  leftToRequest: number
}

/** Whether the amounts entered on a request hold GST, exclude it, or none applies. */
export type GstType = 'INCLUSIVE' | 'EXCLUSIVE' | 'NOT_APPLICABLE'

/** A GST percentage requests can pick: only the percentage is shown there. */
export interface GstRate {
  id: number
  /** Percentage, e.g. 5 or 13.5. */
  rate: number
}

/** A GST percentage as Settings > GST keeps it, with its name. */
export interface GstRateSetting extends GstRate {
  name: string
  /** Amount lines (on payment requests) worked out with it. */
  usedBy: number
}

export interface PaymentRequestListItem {
  /** The brand the payment is for; empty on sample and container requests. */
  platform: ProductPlatform | null
  id: number
  referenceType: ReferenceType
  invoiceNo: string | null
  purchaseOrder: PoRef | null
  invoiceDate: string
  /** This request's own due date (defaulted from the partner's payment term). */
  dueDate: string | null
  containerNo: string | null
  /** The ETA on that container; null without a container, or before it has one. */
  containerEta: string | null
  currency: string
  /** Before GST: what cost analysis uses. */
  amount: number
  gstType: GstType
  gstAmount: number
  /** What is paid: the amount plus its GST when GST is exclusive, otherwise the amount. */
  totalAmount: number
  status: RequestStatus
  /** Set when raised together with other requests (batch form or Excel upload). */
  batchId: number | null
  createdAt: string
  decisionNote: string | null
  remarks: string | null
  partner: { id: number; name: string; type: PartnerType }
  /** Display name of what it is booked to: the L4 cost center's path (or, on older records, the expense type). */
  expenseType: { id: number; name: string }
  costCenter: CostCenterOption | null
  requestedBy: UserRef
  decidedBy: UserRef | null
  documentCount: number
  payment: { paidAmount: number; remaining: number; status: DocStatus } | null
  /** The viewer may edit this request (their own draft or rejected one). */
  canEdit: boolean
}

/** Approved requests split by whether finance has marked their payment paid. */
export type RequestPaymentFilter = 'PAID' | 'UNPAID'

export interface PaymentRequestListParams extends PageParams {
  status?: RequestStatus
  payment?: RequestPaymentFilter
  /** Any of these statuses and/or payment states (a request matching any one is listed). */
  statuses?: RequestStatus[]
  payments?: RequestPaymentFilter[]
  /** Only requests paying this purchase order. */
  purchaseOrderId?: number
  /** Only the requests raised against this purchase invoice. */
  purchaseInvoiceId?: number
  /** Only requests booked to any of these expenses. */
  costCenterIds?: number[]
  /** Only the requests of this batch. */
  batchId?: number
  /** Only requests raised in a batch (`yes`) or on their own (`no`); both means all. */
  batched?: Array<'yes' | 'no'>
  dateFrom?: string
  dateTo?: string
  scope?: 'mine' | 'all'
}

/** List/summary query string: multi-value filters travel as comma lists, empty ones are left out. */
const paymentRequestParams = ({ costCenterIds, batched, statuses, payments, ...params }: Partial<Omit<PaymentRequestListParams, 'search'>>, search?: string) => ({
  ...params,
  search: search || undefined,
  costCenterIds: costCenterIds?.length ? costCenterIds.join(',') : undefined,
  batched: batched?.length ? batched.join(',') : undefined,
  statuses: statuses?.length ? statuses.join(',') : undefined,
  payments: payments?.length ? payments.join(',') : undefined,
})

export interface PaymentRequestSummary {
  byStatus: Record<RequestStatus, number>
  byPayment: Record<RequestPaymentFilter, number>
  all: number
  pendingTotals: Array<{ currency: string; amount: number }>
}

export interface TimelineEvent {
  id: number
  type: 'CREATED' | 'SUBMITTED' | 'NOTIFIED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'POP_ADDED' | 'PAID'
  createdAt: string
  actor: UserRef | null
  payload: Record<string, unknown> | null
}

export interface PaymentRequestDetail {
  id: number
  status: RequestStatus
  referenceType: ReferenceType
  invoiceNo: string | null
  /** Set when the invoice number matched one of our purchase invoices. */
  purchaseInvoiceId: number | null
  purchaseOrder: PoRef | null
  /** The PO this request pays: its own, or the one its purchase invoice belongs to. */
  linkedPurchaseOrder: PoRef | null
  /** The container record matching `containerNo`; null when none matches. */
  linkedContainer: { id: number; containerNo: string } | null
  invoiceDate: string
  dueDate: string | null
  containerNo: string | null
  /** The brand the payment is for; empty on sample and container requests. */
  platform: ProductPlatform | null
  currency: string
  /** The total of `lines`, before GST. */
  amount: number
  gstType: GstType
  gstAmount: number
  /** What is paid: `amount` plus GST when GST is exclusive, otherwise `amount`. */
  totalAmount: number
  /** Snapshot taken when the request was created: the reporting currency, that day's rate and the amount in it. */
  baseCurrency: string | null
  fxRate: number | null
  fxRateAsOf: string | null
  baseAmount: number | null
  /** Amounts and the L4 cost centers they are booked to; an invoice request may have several. */
  lines: PaymentRequestLine[]
  /** Shipment requests: the FBA shipments the carrier's invoice is for. */
  shipments: CarrierShipment[]
  /** Sample requests: the samples this request pays for. */
  samples: PayableSample[]
  remarks: string | null
  decisionNote: string | null
  submittedAt: string | null
  decidedAt: string | null
  partner: { id: number; name: string; type: PartnerType; country: string | null; currency: string; paymentTermDays: number | null }
  /** Display name of what it is booked to: the L4 cost center's path (or, on older records, the expense type). */
  expenseType: { id: number; name: string }
  costCenter: CostCenterOption | null
  marketplace: { id: number; name: string; code?: string } | null
  marketplaceId: number | null
  requestedBy: UserRef
  decidedBy: UserRef | null
  documents: FinanceDocument[]
  events: TimelineEvent[]
  /** The approval chain of its latest submission (who approves, in which order); null when it never had one. */
  approval: PoApproval | null
  paymentDocument: { id: number; status: DocStatus; currency: string; amount: number; paidAmount: number; balance: number } | null
  can: { edit: boolean; submit: boolean; withdraw: boolean; decide: boolean; /** Named on the approval rule as able to reject after approval, and nothing is paid on it yet. */ rejectApproved: boolean; changeExpense: boolean }
}

export interface PaymentRequestLine {
  id: number
  /** Before GST. */
  amount: number
  gstAmount: number
  /** The GST % this amount was worked out at (null without GST). */
  gstRateId: number | null
  gstRate: number | null
  /** The % of the PO's total the amount was entered as; null when it was typed in (a manual amount). */
  percentOfPo: number | null
  /** Optional note on this amount. */
  note: string | null
  costCenter: CostCenterOption | null
}

export interface ExpenseType {
  id: number
  name: string
  sortOrder: number
  isActive: boolean
  /** How many payment requests use this type; only a type with none can be deleted. */
  requestCount?: number
}

export interface Marketplace {
  id: number
  name: string
  code: string
}

export interface Approver {
  user: { id: number; name: string | null; email: string }
  addedBy: UserRef | null
  addedAt?: string | null
}

export interface UserCandidate {
  id: number
  name: string | null
  email: string
}

/* ─────────────── Payment process ─────────────── */

export type DocStatus = 'PAYMENT_PENDING' | 'PARTIALLY_PAID' | 'POP_UPLOADED' | 'PAID' | 'AMOUNT_SETTLED' | 'CANCELLED'

export interface PaymentDocumentListItem {
  id: number
  requestId: number
  partner: { id: number; name: string }
  expenseType: string
  invoiceNo: string | null
  reference: PaymentReference
  purchaseOrderId: number | null
  containerNo: string | null
  remarks: string | null
  requestedBy: UserRef
  requestedAt: string
  currency: string
  amount: number
  paidAmount: number
  balance: number
  status: DocStatus
  /** Only while nothing is paid on it. */
  canCancel: boolean
  cancelReason: string | null
}

export interface PaymentDocumentSummary {
  byStatus: Record<DocStatus, number>
  dueByCurrency: Array<{ currency: string; due: number; paid: number; total: number }>
  paidThisMonth: Array<{ currency: string; amount: number; count: number }>
}

export interface Pop {
  id: number
  type: 'FULL' | 'SPLIT'
  amount: number
  currency: string
  paymentDate: string
  reference: string | null
  baseCurrency: string
  baseAmount: number
  fxRateApplied: number
  fxRateSuggested: number | null
  /** The bank the payment left from; `baseCurrency` is its currency. Null on payments recorded before banks were picked. */
  bankProfile: { id: number; name: string; currency: string } | null
  processedBy: UserRef
  /** Oldest first. */
  documents: FinanceDocument[]
  /** The first proof recorded on the payment: it stays on record and cannot be removed. */
  initialDocumentId: string | null
}

export interface PaymentDocumentDetail {
  id: number
  status: DocStatus
  currency: string
  amount: number
  paidAmount: number
  balance: number
  baseCurrency: string
  markedPaidBy: UserRef | null
  markedPaidAt: string | null
  /** Why it was closed with a balance outstanding (AMOUNT_SETTLED). */
  settledReason: string | null
  canCancel: boolean
  /** Why finance cancelled it (CANCELLED). */
  cancelReason: string | null
  cancelledBy: UserRef | null
  cancelledAt: string | null
  pops: Pop[]
  paymentMethod: { id: number; type: 'BANK' | 'CARD_LINK'; ibanLast4: string | null; accountNumberLast4: string | null; paymentLink: string | null } | null
  request: {
    id: number
    invoiceNo: string | null
    reference: PaymentReference
    containerNo: string | null
    remarks: string | null
    partner: { id: number; name: string }
    /** Display name of what it is booked to: the L4 cost center's path (or, on older records, the expense type). */
  expenseType: { id: number; name: string }
  costCenter: CostCenterOption | null
    /** Documents the requester attached to the request. */
    documents: FinanceDocument[]
  }
}

export interface BankDetails {
  type: 'BANK' | 'CARD_LINK'
  iban: string | null
  accountNumber: string | null
  swiftCode: string | null
  routingNo: string | null
  accountHolder: string | null
  paymentLink: string | null
}

export interface FxQuote {
  from: string
  to: string
  rate: number
  asOf: string
}

export interface PopResult {
  popId: number
  status: DocStatus
  paidAmount: number
  balance: number
}

export interface PartnerRemoval {
  removed: number[]
  skipped: Array<{ id: number; name: string; reason: string }>
}

/* ─────────────── Partner and customer endpoints ─────────────── */

type Builder = Parameters<Parameters<typeof baseApi.injectEndpoints>[0]['endpoints']>[0]

/** One set of CRUD endpoints for a partner-shaped record at `base` (`/finance/partners` or `/finance/customers`). */
function partnerEndpoints(b: Builder, base: string) {
  return {
    list: b.query<Page<PartnerListItem>, PartnerListParams>({
      query: ({ search, ...params }) => ({ url: base, params: { ...params, search: search || undefined } }),
      providesTags: ['FinancePartners'],
    }),
    options: b.query<PartnerOption[], string | void>({
      query: (search) => ({ url: `${base}/options`, params: { search: search || undefined } }),
      transformResponse: unwrap,
      providesTags: ['FinancePartners'],
    }),
    detail: b.query<PartnerDetail, number>({
      query: (id) => `${base}/${id}`,
      transformResponse: unwrap,
      providesTags: ['FinancePartners'],
    }),
    checkName: b.query<Array<{ id: number; name: string; type: PartnerType }>, string>({
      query: (name) => ({ url: `${base}/name-check`, params: { name } }),
      transformResponse: unwrap,
    }),
    /** The record with the payment methods added on the form, in one transaction (no documents). */
    create: b.mutation<PartnerDetail, Record<string, unknown>>({
      query: (body) => ({ url: base, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePartners'],
    }),
    update: b.mutation<PartnerDetail, { id: number; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `${base}/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePartners'],
    }),
    remove: b.mutation<void, number>({
      query: (id) => ({ url: `${base}/${id}`, method: 'DELETE' }),
      invalidatesTags: ['FinancePartners'],
    }),
    /** Deletes those nothing refers to; `skipped` says why each other one was kept. */
    removeMany: b.mutation<PartnerRemoval, number[]>({
      query: (ids) => ({ url: `${base}/bulk-delete`, method: 'POST', body: { ids } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePartners'],
    }),
    addPaymentMethod: b.mutation<PaymentMethod, { partnerId: number; body: FormData }>({
      query: ({ partnerId, body }) => ({ url: `${base}/${partnerId}/payment-methods`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePartners'],
    }),
    removePaymentMethod: b.mutation<void, { partnerId: number; methodId: number }>({
      query: ({ partnerId, methodId }) => ({ url: `${base}/${partnerId}/payment-methods/${methodId}`, method: 'DELETE' }),
      invalidatesTags: ['FinancePartners'],
    }),
    addDocuments: b.mutation<FinanceDocument[], { id: number; body: FormData }>({
      query: ({ id, body }) => ({ url: `${base}/${id}/documents`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePartners'],
    }),
  }
}

/* ─────────────── Endpoints ─────────────── */

export const financeApi = baseApi.injectEndpoints({
  endpoints: (b) => {
    const partners = partnerEndpoints(b, '/finance/partners')
    const customers = partnerEndpoints(b, '/finance/customers')
    return {
    /* partners and customers: the same records and screens, served from two paths */
    getPartners: partners.list,
    getPartnerOptions: partners.options,
    /** Suggested plus user-added payment terms, in days. */
    getPaymentTerms: b.query<number[], void>({ query: () => '/finance/partners/payment-terms', transformResponse: unwrap, providesTags: ['FinancePaymentTerms'] }),
    addPaymentTerm: b.mutation<number[], number>({
      query: (days) => ({ url: '/finance/partners/payment-terms', method: 'POST', body: { days } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinancePaymentTerms'],
    }),
    getPartner: partners.detail,
    checkPartnerName: partners.checkName,
    createPartner: partners.create,
    updatePartner: partners.update,
    deletePartner: partners.remove,
    deletePartners: partners.removeMany,
    addPaymentMethod: partners.addPaymentMethod,
    removePaymentMethod: partners.removePaymentMethod,
    addPartnerDocuments: partners.addDocuments,
    getCustomers: customers.list,
    getCustomerOptions: customers.options,
    getCustomer: customers.detail,
    checkCustomerName: customers.checkName,
    createCustomer: customers.create,
    updateCustomer: customers.update,
    deleteCustomer: customers.remove,
    deleteCustomers: customers.removeMany,
    addCustomerPaymentMethod: customers.addPaymentMethod,
    removeCustomerPaymentMethod: customers.removePaymentMethod,
    addCustomerDocuments: customers.addDocuments,

    /* bank profiles */
    getBankProfiles: b.query<Page<BankProfile>, BankProfileListParams>({
      query: ({ search, ...params }) => ({ url: '/finance/bank-profiles', params: { ...params, search: search || undefined } }),
      providesTags: ['FinanceBankProfiles'],
    }),
    createBankProfile: b.mutation<BankProfile, FormData>({
      query: (body) => ({ url: '/finance/bank-profiles', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceBankProfiles'],
    }),
    updateBankProfile: b.mutation<BankProfile, { id: number; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/finance/bank-profiles/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceBankProfiles'],
    }),
    addBankProfileDocuments: b.mutation<FinanceDocument[], { id: number; body: FormData }>({
      query: ({ id, body }) => ({ url: `/finance/bank-profiles/${id}/documents`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceBankProfiles'],
    }),
    deleteBankProfile: b.mutation<void, number>({
      query: (id) => ({ url: `/finance/bank-profiles/${id}`, method: 'DELETE' }),
      invalidatesTags: ['FinanceBankProfiles'],
    }),

    /* expense types, lookups */
    getExpenseTypes: b.query<ExpenseType[], { includeInactive?: boolean } | void>({
      query: (params) => ({ url: '/finance/expense-types', params: params?.includeInactive ? { includeInactive: 'true' } : undefined }),
      transformResponse: unwrap,
      providesTags: ['FinanceExpenseTypes'],
    }),
    createExpenseType: b.mutation<ExpenseType, { name: string }>({
      query: (body) => ({ url: '/finance/expense-types', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceExpenseTypes'],
    }),
    updateExpenseType: b.mutation<ExpenseType, { id: number; patch: Partial<Pick<ExpenseType, 'name' | 'isActive'>> }>({
      query: ({ id, patch }) => ({ url: `/finance/expense-types/${id}`, method: 'PATCH', body: patch }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceExpenseTypes'],
    }),
    deleteExpenseType: b.mutation<{ id: number }, number>({
      query: (id) => ({ url: `/finance/expense-types/${id}`, method: 'DELETE' }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceExpenseTypes'],
    }),
    getFinanceMarketplaces: b.query<Marketplace[], void>({
      query: () => '/finance/marketplaces',
      transformResponse: unwrap,
    }),

    /* GST rates: the form's choices, and Settings > GST */
    getGstRates: b.query<GstRate[], void>({
      query: () => '/finance/payment-requests/gst-rates',
      transformResponse: unwrap,
      providesTags: ['GstRates'],
    }),
    getGstRateSettings: b.query<GstRateSetting[], void>({
      query: () => '/settings/gst-rates',
      transformResponse: unwrap,
      providesTags: ['GstRates'],
    }),
    createGstRate: b.mutation<GstRateSetting, { name: string; rate: number }>({
      query: (body) => ({ url: '/settings/gst-rates', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['GstRates'],
    }),
    deleteGstRate: b.mutation<void, number>({
      query: (id) => ({ url: `/settings/gst-rates/${id}`, method: 'DELETE' }),
      invalidatesTags: ['GstRates'],
    }),

    /* approvers */
    getApproverStatus: b.query<{
      isApprover: boolean
      canManageExpenseTypes: boolean
      canManageApprovers: boolean
      canWritePartners: boolean
      canWriteCustomers: boolean
      canWriteBankProfiles: boolean
      canWriteCostCenters: boolean
      canCreateRequests: boolean
      canProcessPayments: boolean
    }, void>({
      query: () => '/finance/approvers/me',
      transformResponse: unwrap,
      providesTags: ['FinanceApprovers'],
    }),
    getApprovers: b.query<Approver[], void>({
      query: () => '/finance/approvers',
      transformResponse: unwrap,
      providesTags: ['FinanceApprovers'],
    }),
    getApproverCandidates: b.query<UserCandidate[], string | void>({
      query: (search) => ({ url: '/finance/approvers/candidates', params: { search: search || undefined } }),
      transformResponse: unwrap,
      providesTags: ['FinanceApprovers'],
    }),
    addApprover: b.mutation<void, number>({
      query: (userId) => ({ url: '/finance/approvers', method: 'POST', body: { userId } }),
      invalidatesTags: ['FinanceApprovers'],
    }),
    removeApprover: b.mutation<void, number>({
      query: (userId) => ({ url: `/finance/approvers/${userId}`, method: 'DELETE' }),
      invalidatesTags: ['FinanceApprovers'],
    }),

    /* payment requests */
    getPaymentRequests: b.query<Page<PaymentRequestListItem>, PaymentRequestListParams>({
      query: ({ search, ...params }) => ({ url: '/finance/payment-requests', params: paymentRequestParams(params, search) }),
      providesTags: ['FinanceRequests'],
    }),
    getPaymentRequestSummary: b.query<PaymentRequestSummary, Omit<PaymentRequestListParams, 'page' | 'limit' | 'status' | 'statuses' | 'payments'>>({
      query: ({ search, ...params }) => ({ url: '/finance/payment-requests/summary', params: paymentRequestParams(params, search) }),
      transformResponse: unwrap,
      providesTags: ['FinanceRequests'],
    }),
    getPaymentRequest: b.query<PaymentRequestDetail, number>({
      query: (id) => `/finance/payment-requests/${id}`,
      transformResponse: unwrap,
      providesTags: ['FinanceRequests'],
    }),
    /** Approved, open POs of the chosen supplier, for purchase-order requests. */
    getPayablePurchaseOrders: b.query<PayablePurchaseOrder[], { partnerId: number; search?: string }>({
      query: ({ partnerId, search }) => ({ url: '/finance/payment-requests/purchase-order-options', params: { partnerId, search: search || undefined } }),
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders'],
    }),
    /** The chargeable samples a request can still pay: every supplier's, or one supplier's once picked (a draft's own stay offered). */
    getPayableSamples: b.query<PayableSample[], { partnerId?: number; excludeId?: number }>({
      query: (params) => ({ url: '/finance/payment-requests/payable-samples', params }),
      transformResponse: unwrap,
      providesTags: ['ProcurementPurchaseOrders', 'FinanceRequests'],
    }),
    /** What has already been requested and paid against a PO (its own requests and its invoices'). */
    /** Files of the PO and purchase invoice a request pays, plus our PDF of it. */
    getRequestSourceDocuments: b.query<RequestSourceDocuments, RequestSourceQuery>({
      query: (params) => ({ url: '/finance/payment-requests/source-documents', params }),
      transformResponse: unwrap,
      providesTags: ['FinanceRequests'],
    }),
    getPurchaseOrderPayments: b.query<PurchaseOrderPayment[], { purchaseOrderId: number; purchaseInvoiceId?: number; excludeId?: number }>({
      query: (params) => ({ url: '/finance/payment-requests/purchase-order-payments', params }),
      transformResponse: unwrap,
      providesTags: ['FinanceRequests'],
    }),
    /** The carrier's shipments of one channel (booked with it at the carrier step), for shipment requests. */
    getCarrierShipments: b.query<CarrierShipment[], { partnerId: number; channel?: ShipmentChannel }>({
      query: (params) => ({ url: '/finance/payment-requests/shipment-options', params }),
      transformResponse: unwrap,
    }),
    /** One shipment as the picker lists it, for a request opened from that shipment. */
    getShipmentOption: b.query<CarrierShipment | null, number>({
      query: (id) => ({ url: `/finance/payment-requests/shipment-options/${id}` }),
      transformResponse: unwrap,
    }),
    getPayableInvoices: b.query<PurchaseInvoiceForPayment[], { partnerId: number }>({
      query: (params) => ({ url: '/finance/payment-requests/payable-invoices', params }),
      transformResponse: unwrap,
    }),
    checkDuplicateInvoice: b.query<DuplicateInvoice | null, { partnerId: number; invoiceNo: string; excludeId?: number }>({
      query: (params) => ({ url: '/finance/payment-requests/duplicate-check', params }),
      transformResponse: unwrap,
    }),
    /** Is this invoice number one of our purchase invoices, and is it approved and still owing? */
    /** Active L4 cost centers, with their paths, for the expense picker and the list filter. */
    getLeafCostCenters: b.query<CostCenterOption[], void>({
      query: () => '/finance/cost-centers/leaf-options',
      transformResponse: unwrap,
      providesTags: ['FinanceCostCenters'],
    }),
    checkPurchaseInvoice: b.query<PurchaseInvoiceForPayment | null, { partnerId: number; invoiceNo: string; purchaseInvoiceId?: number }>({
      query: (params) => ({ url: '/finance/payment-requests/invoice-check', params }),
      transformResponse: unwrap,
    }),
    createPaymentRequest: b.mutation<PaymentRequestDetail, FormData>({
      query: (body) => ({ url: '/finance/payment-requests', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests'],
    }),
    updatePaymentRequest: b.mutation<PaymentRequestDetail, { id: number; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/finance/payment-requests/${id}`, method: 'PATCH', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests'],
    }),
    addRequestDocuments: b.mutation<FinanceDocument[], { id: number; body: FormData }>({
      query: ({ id, body }) => ({ url: `/finance/payment-requests/${id}/documents`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests'],
    }),
    removeRequestDocument: b.mutation<void, { id: number; documentId: string }>({
      query: ({ id, documentId }) => ({ url: `/finance/payment-requests/${id}/documents/${documentId}`, method: 'DELETE' }),
      invalidatesTags: ['FinanceRequests'],
    }),
    /** `confirmExcess`: the requester agreed to pay more than the invoice has left. */
    submitPaymentRequest: b.mutation<PaymentRequestDetail, { id: number; confirmExcess?: boolean }>({
      query: ({ id, confirmExcess }) => ({ url: `/finance/payment-requests/${id}/submit`, method: 'POST', body: { confirmExcess } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests'],
    }),
    deletePaymentRequest: b.mutation<void, number>({
      query: (id) => ({ url: `/finance/payment-requests/${id}`, method: 'DELETE' }),
      invalidatesTags: ['FinanceRequests'],
    }),
    withdrawPaymentRequest: b.mutation<PaymentRequestDetail, number>({
      query: (id) => ({ url: `/finance/payment-requests/${id}/withdraw`, method: 'POST' }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests'],
    }),
    /** Admin: books each line (id 0 = a request saved before lines existed) to another L4 expense, in any status. */
    changePaymentRequestExpenses: b.mutation<PaymentRequestDetail, { id: number; lines: Array<{ id: number; costCenterId: number }> }>({
      query: ({ id, lines }) => ({ url: `/finance/payment-requests/${id}/expense`, method: 'PATCH', body: { lines } }),
      transformResponse: unwrap,
      // The Payment Process screens show the request's expense too
      invalidatesTags: ['FinanceRequests', 'FinanceProcess'],
    }),
    approvePaymentRequest: b.mutation<PaymentRequestDetail, { id: number; note?: string; mentions?: number[] }>({
      query: ({ id, note, mentions }) => ({ url: `/finance/payment-requests/${id}/approve`, method: 'POST', body: { note, mentions } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceRequests', 'FinanceProcess'],
    }),
    rejectPaymentRequest: b.mutation<PaymentRequestDetail, { id: number; reason: string; afterApproval?: boolean; mentions?: number[] }>({
      query: ({ id, reason, afterApproval, mentions }) => ({ url: `/finance/payment-requests/${id}/${afterApproval ? 'reject-approved' : 'reject'}`, method: 'POST', body: { reason, mentions } }),
      transformResponse: unwrap,
      // Rejecting an approved request withdraws its payment document too
      invalidatesTags: ['FinanceRequests', 'FinanceProcess'],
    }),

    /* cashflow planning */
    getCashflowPlanning: b.query<CashflowReport, CashflowParams>({
      query: ({ currencies, ...params }) => ({ url: '/finance/cashflow-planning', params: { ...params, currencies: csv(currencies) } }),
      transformResponse: unwrap,
      // Moves whenever a payment is recorded
      providesTags: ['FinanceProcess'],
    }),

    /* partner aging */
    getPartnerAging: b.query<PartnerAgingReport, PartnerAgingParams>({
      query: ({ currencies, ...params }) => ({ url: '/finance/partner-aging', params: { ...params, currencies: csv(currencies) } }),
      transformResponse: unwrap,
      // Moves whenever a request is raised, approved or paid
      providesTags: ['FinanceRequests', 'FinanceProcess'],
    }),

    /* general ledger */
    getGeneralLedger: b.query<GeneralLedger, GeneralLedgerParams>({
      query: (params) => ({ url: '/finance/general-ledger', params }),
      transformResponse: unwrap,
      providesTags: ['FinanceRequests', 'FinanceProcess'],
    }),

    /* payment process */
    getPaymentDocuments: b.query<Page<PaymentDocumentListItem>, PageParams & { statuses?: DocStatus[] }>({
      query: ({ search, statuses, ...params }) => ({ url: '/finance/payment-documents', params: { ...params, search: search || undefined, statuses: statuses?.length ? statuses.join(',') : undefined } }),
      providesTags: ['FinanceProcess'],
    }),
    getPaymentDocumentSummary: b.query<PaymentDocumentSummary, { search?: string } | void>({
      query: (params) => ({ url: '/finance/payment-documents/summary', params: { search: params?.search || undefined } }),
      transformResponse: unwrap,
      providesTags: ['FinanceProcess'],
    }),
    getPaymentDocument: b.query<PaymentDocumentDetail, number>({
      query: (id) => `/finance/payment-documents/${id}`,
      transformResponse: unwrap,
      providesTags: ['FinanceProcess'],
    }),
    getFxToday: b.query<FxQuote, { from: string; to?: string }>({
      query: (params) => ({ url: '/finance/fx-rates/today', params }),
      transformResponse: unwrap,
    }),
    addPop: b.mutation<PopResult, { id: number; body: FormData }>({
      query: ({ id, body }) => ({ url: `/finance/payment-documents/${id}/pops`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceProcess', 'FinanceRequests'],
    }),
    /** Proof documents stay correctable after a payment is marked paid. */
    addPopDocuments: b.mutation<FinanceDocument[], { id: number; popId: number; body: FormData }>({
      query: ({ id, popId, body }) => ({ url: `/finance/payment-documents/${id}/pops/${popId}/documents`, method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceProcess'],
    }),
    removePopDocument: b.mutation<void, { id: number; popId: number; documentId: string }>({
      query: ({ id, popId, documentId }) => ({ url: `/finance/payment-documents/${id}/pops/${popId}/documents/${documentId}`, method: 'DELETE' }),
      invalidatesTags: ['FinanceProcess'],
    }),
    /** The reference also stays correctable after a payment is marked paid; `null` clears it. */
    updatePopReference: b.mutation<Pick<Pop, 'id' | 'reference'>, { id: number; popId: number; reference: string | null }>({
      query: ({ id, popId, reference }) => ({ url: `/finance/payment-documents/${id}/pops/${popId}`, method: 'PATCH', body: { reference } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceProcess'],
    }),
    /** Only while nothing is paid on it; the reason is required. */
    cancelPayment: b.mutation<PaymentDocumentDetail, { id: number; reason: string; mentions?: number[] }>({
      query: ({ id, reason, mentions }) => ({ url: `/finance/payment-documents/${id}/cancel`, method: 'POST', body: { reason, mentions } }),
      transformResponse: unwrap,
      invalidatesTags: ['FinanceProcess', 'FinanceRequests'],
    }),
    revealBankDetails: b.mutation<BankDetails, number>({
      query: (id) => ({ url: `/finance/payment-documents/${id}/bank-details`, method: 'POST' }),
      transformResponse: unwrap,
    }),
    }
  },
})

export const {
  useGetPartnersQuery,
  useGetPartnerOptionsQuery,
  useGetGeneralLedgerQuery,
  useGetPaymentTermsQuery,
  useAddPaymentTermMutation,
  useGetPartnerQuery,
  useLazyCheckPartnerNameQuery,
  useCreatePartnerMutation,
  useAddPartnerDocumentsMutation,
  useUpdatePartnerMutation,
  useDeletePartnerMutation,
  useDeletePartnersMutation,
  useAddPaymentMethodMutation,
  useRemovePaymentMethodMutation,
  useGetCustomersQuery,
  useGetCustomerOptionsQuery,
  useGetCustomerQuery,
  useLazyCheckCustomerNameQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useDeleteCustomersMutation,
  useAddCustomerPaymentMethodMutation,
  useRemoveCustomerPaymentMethodMutation,
  useAddCustomerDocumentsMutation,
  useGetBankProfilesQuery,
  useCreateBankProfileMutation,
  useUpdateBankProfileMutation,
  useAddBankProfileDocumentsMutation,
  useDeleteBankProfileMutation,
  useGetExpenseTypesQuery,
  useCreateExpenseTypeMutation,
  useUpdateExpenseTypeMutation,
  useDeleteExpenseTypeMutation,
  useGetFinanceMarketplacesQuery,
  useGetGstRatesQuery,
  useGetGstRateSettingsQuery,
  useCreateGstRateMutation,
  useDeleteGstRateMutation,
  useGetApproverStatusQuery,
  useGetApproversQuery,
  useGetApproverCandidatesQuery,
  useAddApproverMutation,
  useRemoveApproverMutation,
  useGetPaymentRequestsQuery,
  useGetPaymentRequestSummaryQuery,
  useGetPaymentRequestQuery,
  useLazyCheckDuplicateInvoiceQuery,
  useLazyCheckPurchaseInvoiceQuery,
  useGetPayableInvoicesQuery,
  useGetCarrierShipmentsQuery,
  useGetShipmentOptionQuery,
  useGetPurchaseOrderPaymentsQuery,
  useGetRequestSourceDocumentsQuery,
  useGetLeafCostCentersQuery,
  useGetPayablePurchaseOrdersQuery,
  useGetPayableSamplesQuery,
  useAddPopDocumentsMutation,
  useRemovePopDocumentMutation,
  useUpdatePopReferenceMutation,
  useCreatePaymentRequestMutation,
  useUpdatePaymentRequestMutation,
  useAddRequestDocumentsMutation,
  useRemoveRequestDocumentMutation,
  useSubmitPaymentRequestMutation,
  useWithdrawPaymentRequestMutation,
  useDeletePaymentRequestMutation,
  useChangePaymentRequestExpensesMutation,
  useApprovePaymentRequestMutation,
  useRejectPaymentRequestMutation,
  useGetPaymentDocumentsQuery,
  useGetPaymentDocumentSummaryQuery,
  useGetPaymentDocumentQuery,
  useGetFxTodayQuery,
  useAddPopMutation,
  useCancelPaymentMutation,
  useRevealBankDetailsMutation,
  useGetPartnerAgingQuery,
  useGetCashflowPlanningQuery,
} = financeApi
