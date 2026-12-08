import { addDays, format, isValid, parseISO } from 'date-fns'

/** Suggested terms; a partner may also be given any whole number of days up to MAX_PAYMENT_TERM_DAYS. Keep the max in step with the backend's finance/common/payment-term.ts. */
export const PAYMENT_TERM_DAYS = [15, 30, 45, 60, 90, 120] as const
export const MAX_PAYMENT_TERM_DAYS = 365

export const isValidPaymentTerm = (days: number) => Number.isInteger(days) && days >= 1 && days <= MAX_PAYMENT_TERM_DAYS

export const paymentTermLabel = (days: number | null | undefined): string => (days ? `${days} days` : 'No payment term')


/** The due date (yyyy-MM-dd) of an invoice dated `invoiceDate` (yyyy-MM-dd) under a term; empty without both. */
export function dueDateFor(invoiceDate: string, termDays: number | null | undefined): string {
  const date = parseISO(invoiceDate)
  return termDays && isValid(date) ? format(addDays(date, termDays), 'yyyy-MM-dd') : ''
}
