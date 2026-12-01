import type { StatusTone } from '@/components/status-badge/StatusBadge'
import type { Choice } from '@/components/choice-select/ChoiceSelect'
import type { FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import type { FeeStatus, FeeType } from './types'

export const FEE_TYPE_META: Record<FeeType, { label: string; tone: StatusTone }> = {
  FBA_FULFILLMENT: { label: 'FBA fulfillment', tone: 'info' },
  REFERRAL: { label: 'Referral', tone: 'warning' },
  STORAGE: { label: 'Storage', tone: 'neutral' },
}

export const STATUS_META: Record<FeeStatus, { label: string; tone: StatusTone }> = {
  NEW: { label: 'New', tone: 'danger' },
  INVESTIGATING: { label: 'Investigating', tone: 'warning' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'info' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
}

export const FEE_TYPES = Object.keys(FEE_TYPE_META) as FeeType[]
export const FEE_STATUSES = Object.keys(STATUS_META) as FeeStatus[]

export const FEE_TYPE_OPTIONS: FilterOption<FeeType>[] = FEE_TYPES.map((value) => ({ value, label: FEE_TYPE_META[value].label }))
export const STATUS_OPTIONS: FilterOption<FeeStatus>[] = FEE_STATUSES.map((value) => ({ value, label: STATUS_META[value].label }))
export const STATUS_CHOICES: Choice<FeeStatus>[] = STATUS_OPTIONS.map(({ value, label }) => ({ value, label }))

/** The statuses that still need somebody's attention. */
export const OPEN_STATUSES: FeeStatus[] = ['NEW', 'INVESTIGATING']

export const feeAmount = (value: number, currency: string | null) => `${currency ?? 'CAD'} ${value.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const percent = (value: number | null) => (value === null ? '' : ` (+${Math.round(value * 100)}%)`)

/** Address params the Dashboard's links and cards open the Fee changes tab with. */
export const changesLink = (params: Record<string, string | undefined>) => {
  const query = new URLSearchParams({ tab: 'changes' })
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value)
  return `/dashboard/alerts/fees?${query}`
}
