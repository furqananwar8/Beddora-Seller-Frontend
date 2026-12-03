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
  packing: { stages: Array<{ stage: string; count: number; units: number; ofUnits: number; value: Money }> }
  suppliers: { suppliers: Array<{ id: number; name: string; count: number; value: Money; paidPercent: number; avgApproveDays: number }>; others: number }
  'approval-speed': { avgDays: number; slow: number; approved: number; rejected: number }
  destinations: { destinations: Record<string, { count: number; value: Money }> }
  etd: { overdue: number; soon: number; ok: number }
  lists: {
    pending: { count: number; items: Array<PoRef & { days: number }> }
    noRequest: { count: number; items: Array<PoRef & { amount: number; currency: string }> }
    overdue: { count: number; items: Array<PoRef & { days: number }> }
  }
}

export type PoDashboardData = Partial<PoDashboardSections>

export interface PoDashboardParams {
  from: string
  to: string
  destinations: string[]
  supplierIds: number[]
}
