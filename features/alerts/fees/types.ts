export type FeeType = 'FBA_FULFILLMENT' | 'REFERRAL' | 'STORAGE'
export type FeeStatus = 'NEW' | 'INVESTIGATING' | 'ACKNOWLEDGED' | 'RESOLVED'

/** One Amazon fee increase for a SKU, as the Fee changes table lists it. */
export interface FeeChangeRow {
  id: number
  sku: string
  asin: string
  productName: string | null
  countryCode: string
  feeType: FeeType
  reason: string
  currency: string | null
  oldAmount: number
  newAmount: number
  increase: number
  increasePct: number | null
  /** YYYY-MM-DD: the day the new fee was first seen. */
  effectiveDate: string
  monthlyImpact: number | null
  status: FeeStatus
  note: string | null
}

export interface FeeFacts {
  tier?: string | null
  dims?: [number, number, number] | null
  dimUnit?: string | null
  weight?: number | null
  weightUnit?: string | null
  price?: number | null
}

export interface FeeChangeDetail extends FeeChangeRow {
  priceAtChange: number | null
  before: FeeFacts | null
  after: FeeFacts | null
  /** Every fee of the SKU: what it was before its latest increase and what it is now. */
  stack: Array<{ feeType: FeeType; previous: number | null; current: number | null; changedInThisRow: boolean }>
  trend: Array<{ date: string; amount: number; kind: 'before' | 'after' }>
}

export interface FeeSummary {
  totalChanges: number
  open: { changes: number; skus: number }
  /** Money at stake per month, per currency (currencies are never added together). */
  impact: Array<{ currency: string; total: number }>
  byType: Array<{ feeType: FeeType; count: number; averageIncrease: number }>
  top: Array<{ id: number; sku: string; countryCode: string; feeType: FeeType; currency: string | null; monthlyImpact: number }>
  weekly: Array<{ weekStart: string; fulfillment: number; other: number }>
}

export interface FeeScope {
  countries: string[]
  feeTypes: FeeType[]
  from?: string
  to?: string
}

export interface FeeChangeListParams extends FeeScope {
  page: number
  limit: number
  search: string
  statuses: FeeStatus[]
}
