import type { PoStatus } from '@/services/api/procurement.api'

/** Amounts per currency (`{ CAD: 1200, USD: 300 }`): the two are never added together. */
export type Money = Record<string, number>

export interface PoRef {
  id: number
  poNo: string
  supplier: string
}

/** One entry per streamed event; mirrors `po-dashboard.ts` on the server. */
export interface PoDashboardSections {
  kpis: {
    pending: { count: number; oldestDays: number }
    approved: { count: number; byCurrency: Record<string, number> }
    value: Money
    paid: Money
    toPay: { money: Money; pos: number }
    /** Converting to CAD: approved USD POs left in USD because they have no exchange rate yet. */
    withoutRate: number
    etdOverdue: { count: number; notInProduction: number }
  }
  'approvals-by-date': { days: Array<{ date: string; count: number }> }
  'payments-by-month': { months: Array<{ month: string; paid: Money; requested: Money }>; requestCount: number }
  pipeline: { counts: Partial<Record<PoStatus, number>> }
  unpaid: {
    unpaid: { count: number; money: Money }
    partial: { count: number; money: Money }
    paid: { count: number; money: Money }
    top: Array<{ id: number; poNo: string; supplier: string; amount: number; currency: string; approvedAt: string | null; requestCount: number }>
  }
  packing: { stages: Array<{ stage: string; count: number; pos: Array<{ id: number; poNo: string; supplier: string; amount: number; currency: string }>; units: number; ofUnits: number; value: Money }> }
  suppliers: { suppliers: Array<{ id: number; name: string; count: number; value: Money; paidPercent: number; avgApproveDays: number }>; others: number }
  'approval-speed': { avgDays: number; slow: number; approved: number; rejected: number }
  destinations: { destinations: Record<string, { count: number; value: Money }> }
  etd: { overdue: number; soon: number; ok: number }
  'payments-due': { count: number; money: Money; items: Array<PoRef & { part: string; term: string; amount: number; currency: string }> }
  lists: {
    pending: { count: number; items: Array<PoRef & { days: number }> }
    noRequest: { count: number; items: Array<PoRef & { amount: number; currency: string }> }
    overdue: { count: number; items: Array<PoRef & { days: number }> }
  }
}

export type PoDashboardSection = keyof PoDashboardSections
export type PoDashboardData = Partial<PoDashboardSections>

/** Every section the stream sends, in the order its cards appear. */
export const ALL_SECTIONS: readonly PoDashboardSection[] = ['kpis', 'approvals-by-date', 'payments-by-month', 'pipeline', 'unpaid', 'packing', 'suppliers', 'approval-speed', 'destinations', 'etd', 'payments-due', 'lists']

export interface PoDashboardParams {
  from: string
  to: string
  destinations: string[]
  supplierIds: number[]
  /** CAD: every USD PO is added in CAD at its own exchange rate. */
  convert?: 'CAD'
}
