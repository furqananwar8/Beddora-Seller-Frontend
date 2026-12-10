import { z } from 'zod'
import type { ReceivingLine } from '@/services/api/inboundReceiving.api'

/** A whole number of units typed into a cell; blank counts as zero when the units are added up. */
const units = z
  .string()
  .trim()
  .regex(/^\d*$/, 'Whole units only')
  .max(9, 'Too large')

const lineSchema = z
  .object({ lineId: z.number(), expected: z.number(), total: z.number(), good: units, damaged: units, shortage: units })
  .superRefine((line, ctx) => {
    const counted = toUnits(line.good) + toUnits(line.damaged) + toUnits(line.shortage)
    // More than the packaging list is allowed (the receiver confirms it); fewer than it is not, that is what shortage is for
    if (counted < line.expected) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['shortage'], message: `Good, damaged and short must add up to at least ${line.expected} (now ${counted})` })
    } else if (counted > line.expected && toUnits(line.shortage) > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['shortage'], message: 'A line with more units than the packaging list cannot also be short' })
    }
  })

export const receivingSchema = z.object({
  lines: z.array(lineSchema).min(1),
  /** PNG data URL; the form cannot be submitted without it. */
  signature: z.string().min(1, 'Sign to confirm the receipt'),
})

export type ReceivingFormValues = z.infer<typeof receivingSchema>

export const toUnits = (value: string): number => (value === '' ? 0 : Number(value))

/** `total` is what the row's three cells add up to: the expected units, plus any units scanned over them. */
type Row = Pick<ReceivingFormValues['lines'][number], 'damaged' | 'shortage'> & { total: number }

/** Units counted beyond the packaging list on one line (0 when it is not over). */
export const overOf = (line: Pick<ReceivingFormValues['lines'][number], 'expected' | 'good' | 'damaged' | 'shortage'>): number => Math.max(0, toUnits(line.good) + toUnits(line.damaged) + toUnits(line.shortage) - line.expected)

/**
 * The cells a row needs once damaged or shortage is typed, so good + damaged + shortage always equals the expected units
 * and the receiver does not retype them. Good is whatever is left. The typed cell is capped at what the row can hold, and
 * the other of damaged/shortage gives way only when there is no room left for it (damaged units arrived, so they are not
 * short). Only the cells that change are returned; null while a cell holds something that is not a whole number yet.
 */
export function rebalanced(line: Row, edited: 'damaged' | 'shortage'): Partial<Record<'good' | 'damaged' | 'shortage', string>> | null {
  if (!/^\d*$/.test(line.damaged) || !/^\d*$/.test(line.shortage)) return null
  let damaged = toUnits(line.damaged)
  let shortage = toUnits(line.shortage)
  if (edited === 'damaged') {
    damaged = Math.min(damaged, line.total)
    shortage = Math.min(shortage, line.total - damaged)
  } else {
    shortage = Math.min(shortage, line.total)
    damaged = Math.min(damaged, line.total - shortage)
  }
  return {
    good: String(line.total - damaged - shortage),
    ...(damaged !== toUnits(line.damaged) && { damaged: String(damaged) }),
    ...(shortage !== toUnits(line.shortage) && { shortage: String(shortage) }),
  }
}

/** Good + damaged: what physically arrived. */
export const actualOf = (line: Pick<ReceivingFormValues['lines'][number], 'good' | 'damaged'>): number => toUnits(line.good) + toUnits(line.damaged)

/**
 * One line's starting units. With scanning done for the container they follow the scan: damaged is what was said at the
 * review step, good is every other scanned unit, and shortage is whatever of the expected units was not scanned. Without a
 * scan everything is assumed good and nothing damaged or short, so the receiver only types the exceptions. Either way the
 * three add up to the expected units.
 */
export function startingUnits(line: ReceivingLine, scanStarted: boolean): { good: number; damaged: number; shortage: number; total: number } {
  // Scanned units past the packaging list are part of the count the receiver confirms
  const total = line.expectedUnits + (scanStarted ? line.scanned.overUnits : 0)
  if (!scanStarted) return { good: line.expectedUnits, damaged: 0, shortage: 0, total }
  const damaged = Math.min(total, line.scanned.damagedUnits)
  const good = Math.min(total - damaged, line.scanned.goodUnits)
  return { good, damaged, shortage: total - damaged - good, total }
}

export const defaultsFor = (lines: ReceivingLine[], scanStarted = false): ReceivingFormValues => ({
  lines: lines.map((line) => {
    const start = startingUnits(line, scanStarted)
    return { lineId: line.lineId, expected: line.expectedUnits, total: start.total, good: String(start.good), damaged: String(start.damaged), shortage: String(start.shortage) }
  }),
  signature: '',
})
