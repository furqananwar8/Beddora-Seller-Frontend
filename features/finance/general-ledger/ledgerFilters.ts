import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import type { GeneralLedgerParams, PartnerOption } from '@/services/api/finance.api'

export interface LedgerFilters extends Record<string, unknown> {
  partner: PartnerOption | null
  /** Entry dates; empty is the whole history. */
  range: DateRangeValue
}

export const defaultLedgerFilters = (): LedgerFilters => ({
  partner: null,
  range: { startDate: null, endDate: null, presetId: null },
})

/** The applied filters as the ledger endpoint takes them; null until a supplier is picked. */
export const ledgerParams = ({ partner, range }: LedgerFilters): GeneralLedgerParams | null =>
  partner ? { partnerId: partner.id, from: range.startDate ?? undefined, to: range.endDate ?? undefined } : null
