import type { BadgeProps } from '@/design-system/badges'
import { RECEIVING_ROUTES } from '@/features/inventory/inbound-receiving/routes'
import { orderSearchHref } from '@/features/shipping/shippingMeta'
import type { ReturnCondition, ScanCodeField, ScanDirection, ScanLineState, ScanScenario, ScanSessionLine, ScanSessionScan, ScanSessionSummary } from '@/services/api/barcode.api'

/** The record a scan is started from; the scan screen and the stock movement follow from it. */
export interface ScanTarget {
  scenario: ScanScenario
  sourceId: string
}

/** Where each kind of record is scanned from, for the listing and the detail page. */
/** The pool a shipment's channel takes stock from, as the team calls it. */
export const poolName = (channel: string | null | undefined) => (channel === 'WALMART_WFS' ? 'WFS' : 'FBA')

export const SOURCE_LABEL: Record<ScanScenario, string> = { FBA_WFS: 'Shipment', FBM_ORDER: 'Order', MANUAL_ORDER: 'Order', CONTAINER: 'Receiving' }

export const CHANNEL_LABEL: Record<string, string> = {
  AMAZON_FBA: 'Amazon FBA',
  WALMART_WFS: 'Walmart WFS',
  amazon: 'Amazon FBM',
  walmart: 'Walmart',
  temu: 'Temu',
  bestbuy: 'Best Buy',
  shein: 'Shein',
  INBOUND: 'Inbound',
}
export const channelName = (channel: string | null) => (channel ? CHANNEL_LABEL[channel] ?? channel : '-')

/** The wording on the listing: in progress, completed or discarded (unmatched UPCs show in the Not matched column). */
export function sessionStatus(session: Pick<ScanSessionSummary, 'status' | 'notMatched'>): { label: string; tone: 'live' | 'ok' | 'warn' | 'neutral' } {
  if (session.status === 'IN_PROGRESS') return { label: 'In progress', tone: 'live' }
  if (session.status === 'DISCARDED') return { label: 'Discarded', tone: 'neutral' }
  return { label: 'Completed', tone: 'ok' }
}

export const sessionCode = (id: number) => `S-${id}`

/** Same rules as the product form: a UPC is 8, 12, 13 or 14 digits; an ASIN is 10 letters or digits. */
export const CODE_FIELDS: Array<{ field: ScanCodeField; label: string; valid: (code: string) => boolean }> = [
  { field: 'upc', label: 'UPC', valid: (code) => /^(\d{8}|\d{12,14})$/.test(code) },
  { field: 'asin', label: 'ASIN', valid: (code) => /^[A-Za-z0-9]{10}$/.test(code) },
]

export const sessionHref = (id: number, condition?: ReturnCondition) => `/dashboard/barcode/session/${id}${condition ? `?condition=${condition}` : ''}`

export const DIRECTION_META: Record<ScanDirection, { label: string; hint: string; badge: NonNullable<BadgeProps['variant']> }> = {
  OUT: { label: 'Inventory out', hint: 'Units are leaving: shipping to a customer or to the channel.', badge: 'warning' },
  IN: { label: 'Inventory in', hint: 'Units are coming back: a return. Each unit is added back by its condition.', badge: 'success' },
}

/** A container's units come IN as received stock, not as a return: its wording and its two conditions. */
export const isReceipt = (scenario: ScanScenario) => scenario === 'CONTAINER'
export const inHint = (scenario: ScanScenario) => (isReceipt(scenario) ? 'Units are arriving: the container delivered to the warehouse. They are counted here; inventory is updated when the receipt is signed in Inbound Receiving.' : DIRECTION_META.IN.hint)
/** Going out (or a receiving) a unit is good or damaged; a return can also be a normal return. */
export const conditionsFor = (scenario: ScanScenario, direction: ScanDirection = 'IN'): ReturnCondition[] => (isReceipt(scenario) || direction === 'OUT' ? ['SELLABLE', 'DAMAGED'] : ['SELLABLE', 'NORMAL_RETURN', 'DAMAGED'])
export const conditionName = (scenario: ScanScenario, value: ReturnCondition, fallback: string) => (isReceipt(scenario) ? (value === 'SELLABLE' ? 'Good' : 'Damaged') : fallback)

export const LINE_STATE_META: Record<ScanLineState, { label: string; badge: NonNullable<BadgeProps['variant']> }> = {
  NOT_STARTED: { label: 'Not started', badge: 'secondary' },
  IN_PROGRESS: { label: 'In progress', badge: 'primary' },
  MATCHED: { label: 'Matched', badge: 'success' },
  OVER: { label: 'Over', badge: 'error' },
}

export const SCAN_STATE_META: Record<ScanSessionScan['state'], { label: string; badge: NonNullable<BadgeProps['variant']> }> = {
  COUNTED: { label: 'Counted', badge: 'success' },
  NOT_ON_RECORD: { label: 'Not on this record', badge: 'warning' },
  NOT_IN_INVENTORY: { label: 'Not in inventory', badge: 'error' },
}

/** The page of the record a session or flag is about, so its source can be opened and checked. */
export function sourceHref(s: Pick<ScanSessionSummary, 'scenario' | 'sourceId'>): string {
  if (s.scenario === 'CONTAINER') return RECEIVING_ROUTES.update(s.sourceId)
  if (s.scenario === 'FBA_WFS') return `/dashboard/inventory/shipments?search=${encodeURIComponent(`SHP-${s.sourceId.padStart(4, '0')}`)}`
  // a manual shipment's id is manual:<id>; the Orders screen finds it by its booking number
  if (s.scenario === 'MANUAL_ORDER') return orderSearchHref(`SHP-${s.sourceId.split(':')[1].padStart(6, '0')}`)
  // an order's id is channel:market:orderId
  return orderSearchHref(s.sourceId.split(':').slice(2).join(':'))
}

/** A channel SKU mapped to several internal SKUs: the scanner picks which one is scanned. One entry per such channel SKU. */
export interface ChoiceGroup {
  channelSku: string
  lines: ScanSessionLine[]
}
export function choiceGroups(lines: ScanSessionLine[]): ChoiceGroup[] {
  const groups = new Map<string, ScanSessionLine[]>()
  for (const line of byId(lines)) if (line.choiceGroup) groups.set(line.choiceGroup, [...(groups.get(line.choiceGroup) ?? []), line])
  return [...groups].map(([channelSku, grouped]) => ({ channelSku, lines: grouped }))
}

/** Once a SKU is picked for a channel SKU, only that one shows and counts: the other mapped SKUs are not part of this scan. */
export const shownLines = (lines: ScanSessionLine[]) => byId(lines).filter((l) => !l.choiceGroup || l.selected || !lines.some((o) => o.choiceGroup === l.choiceGroup && o.selected))

/** The API returns lines in whatever order the database gives after an update; creation order keeps screens steady. */
const byId = (lines: ScanSessionLine[]) => [...lines].sort((a, b) => a.id - b.id)
