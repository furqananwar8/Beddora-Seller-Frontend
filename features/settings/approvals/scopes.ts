import type { ApprovalRule } from '@/services/api/approvals.api'

/** Which kinds of record a step serves (a payment request: shipment, or the "other payments": invoice, PO, sample). Mirrors the server's `stepsFor`. */

type Scopes = Pick<ApprovalRule, 'scopes' | 'scopeFallback'>

/** The kinds a shipment falls back to: ticking all of them is "Other payments". */
export const otherKeys = ({ scopeFallback }: Scopes): string[] => Object.values(scopeFallback)[0] ?? []

export const SHIPMENT = 'SHIPMENT'

/** The steps (by index) a record of this kind goes through. */
export function routeOf(rule: Scopes, steps: Array<{ appliesTo: string[] }>, kind: string): number[] {
  const all = steps.map((_, index) => index)
  const own = all.filter((i) => steps[i].appliesTo.length === 0 || steps[i].appliesTo.includes(kind))
  const shared = rule.scopeFallback[kind]
  if (!shared || own.some((i) => steps[i].appliesTo.includes(kind))) return own
  return all.filter((i) => steps[i].appliesTo.length === 0 || shared.every((key) => steps[i].appliesTo.includes(key)))
}

/** Short badge for a step: "Shipment only", "Other payments", "Shipment + other", or the picked kinds. */
export function scopeBadge(rule: Scopes, appliesTo: string[]): string {
  const other = otherKeys(rule)
  const hasOther = other.length > 0 && other.every((key) => appliesTo.includes(key))
  const hasShipment = appliesTo.includes(SHIPMENT)
  if (hasShipment && hasOther) return 'Shipment + other'
  if (hasOther && !hasShipment) return 'Other payments'
  if (hasShipment && appliesTo.length === 1) return 'Shipment only'
  return appliesTo.map((key) => rule.scopes.find((scope) => scope.key === key)?.label ?? key).join(', ') || 'Nothing picked'
}
