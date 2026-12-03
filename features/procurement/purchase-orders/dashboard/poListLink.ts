import type { PaymentState, PoDestination, PoStatus } from '@/services/api/procurement.api'

const LIST = '/dashboard/procurement/purchase-orders'

/** The list filters a dashboard card can open the list with. */
export interface PoListLink {
  statuses?: PoStatus[]
  paymentStatuses?: PaymentState[]
  etdAlerts?: Array<'OVERDUE' | 'SOON' | 'OK'>
  destinations?: PoDestination[]
  supplierIds?: number[]
  open?: 'OPEN' | 'CLOSED'
}

const LISTS = ['statuses', 'paymentStatuses', 'etdAlerts', 'destinations'] as const

/** The list tab, with these filters already applied (read back by `poListFromAddress`). */
export function poListHref(link: PoListLink): string {
  const query = new URLSearchParams({ tab: 'list' })
  for (const name of LISTS) if (link[name]?.length) query.set(name, link[name]!.join(','))
  if (link.supplierIds?.length) query.set('supplierIds', link.supplierIds.join(','))
  if (link.open) query.set('open', link.open)
  return `${LIST}?${query}`
}

const split = (value: string | null) => (value ? value.split(',').filter(Boolean) : undefined)

/** The filters carried in the page address; only what it names, so the rest keep their defaults. */
export function poListFromAddress(params: { get: (name: string) => string | null }): PoListLink {
  const link: Record<string, unknown> = {}
  for (const name of LISTS) {
    const values = split(params.get(name))
    if (values) link[name] = values
  }
  const suppliers = split(params.get('supplierIds'))?.map(Number).filter(Number.isFinite)
  if (suppliers?.length) link.supplierIds = suppliers
  const open = params.get('open')
  if (open === 'OPEN' || open === 'CLOSED') link.open = open
  return link as PoListLink
}
