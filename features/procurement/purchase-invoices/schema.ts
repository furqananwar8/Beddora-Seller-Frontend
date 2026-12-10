import type { ChangeEvent } from 'react'
import type { Path, UseFormRegister } from 'react-hook-form'
import { z } from 'zod'
import { parseAmount } from '@/features/finance/payment-requests/schema'
import type { InvoiceableBatch, PoProduct, PurchaseInvoiceBody, PurchaseInvoiceDetail, PurchaseOrderDetail } from '@/services/api/procurement.api'

/** Same cap as the server. */
export const MAX_EXPENSES = 20

/** The expense (L4 cost center) a row is booked to. */
const costCenterId = z.string().min(1, 'Choose an expense')

const isMoney = (value: string) => /^\d+(\.\d+)?$/.test(value.trim())

/** Digits only, plus one decimal point with at most two decimals when `decimals`. */
const cleanNumber = (value: string, decimals: boolean) => {
  const [whole, ...rest] = value.replace(decimals ? /[^\d.]/g : /\D/g, '').split('.')
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole
}

/** `register` for a number field that cannot take anything but digits (and, for amounts, one decimal point): typing or pasting a sign, a letter or "e" is dropped. */
export const registerNumber = (register: UseFormRegister<PurchaseInvoiceFormValues>, name: Path<PurchaseInvoiceFormValues>, decimals = true) => {
  const field = register(name)
  return {
    ...field,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = cleanNumber(event.target.value, decimals)
      return field.onChange(event)
    },
  }
}

/** One SKU: the PO's quantity and rate are shown for reference (0 for a SKU the PO does not have), the invoiced ones are typed. */
const lineSchema = z.object({
  productId: z.number(),
  ref: z.string(),
  label: z.string(),
  poUnits: z.number(),
  poUnitPrice: z.number(),
  units: z.string().refine((value) => /^\d+$/.test(value.trim()), 'Whole number'),
  unitPrice: z.string().refine(isMoney, 'Enter a rate'),
  costCenterId,
})

const expenseSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120, 'Keep it under 120 characters'),
  remarks: z.string().trim().max(500, 'Keep it under 500 characters'),
  amount: z
    .string()
    .refine(isMoney, 'Enter a price')
    .refine((value) => parseAmount(value) > 0, 'Must be greater than zero'),
  costCenterId,
})

/** A refund / return: typed as a plain amount, always shown and saved as negative and taken off the invoice total. */
const refundSchema = expenseSchema.extend({
  amount: z
    .string()
    .refine(isMoney, 'Enter an amount')
    .refine((value) => parseAmount(value) !== 0, 'Must not be zero'),
})

export type InvoiceLineValues = z.infer<typeof lineSchema>
export type InvoiceExpenseValues = z.infer<typeof expenseSchema>

export const purchaseInvoiceSchema = z
  .object({
    partnerId: z.string().min(1, 'Choose a partner'),
    invoiceNo: z.string().trim().min(1, 'Reference number is required').max(80, 'Keep it under 80 characters'),
    invoiceDate: z.string().min(1, 'Invoice date is required'),
    marketplaceId: z.string(),
    /** The purchase order's currency. */
    currency: z.string().min(1, 'Choose a currency'),
    remarks: z.string().trim().max(1000, 'Keep it under 1000 characters'),
    lines: z.array(lineSchema),
    expenses: z.array(expenseSchema).max(MAX_EXPENSES, `Up to ${MAX_EXPENSES} additional expenses`),
    refunds: z.array(refundSchema).max(MAX_EXPENSES, `Up to ${MAX_EXPENSES} refunds / returns`),
  })
  .refine((values) => invoiceTotals(values).amount > 0, { path: ['lines'], message: 'The invoice total must be greater than zero' })

export type PurchaseInvoiceFormValues = z.infer<typeof purchaseInvoiceSchema>

export const emptyExpense: InvoiceExpenseValues = { name: '', remarks: '', amount: '', costCenterId: '' }

export const emptyFormValues: PurchaseInvoiceFormValues = {
  partnerId: '',
  invoiceNo: '',
  invoiceDate: '',
  marketplaceId: '',
  currency: '',
  remarks: '',
  lines: [],
  expenses: [],
  refunds: [],
}

const round = (value: number) => Math.round(value * 100) / 100
/** Unparsable while typing counts as 0, so totals stay live. */
const number = (value: string) => (Number.isFinite(parseAmount(value)) ? parseAmount(value) : 0)

export const lineAmount = (line: Pick<InvoiceLineValues, 'units' | 'unitPrice'>) => round(number(line.units) * number(line.unitPrice))
export const poLineAmount = (line: Pick<InvoiceLineValues, 'poUnits' | 'poUnitPrice'>) => round(line.poUnits * line.poUnitPrice)

/** PO total, invoiced goods, expenses and the invoice amount (goods + expenses), as the server works it out. */
export function invoiceTotals(values: { lines: InvoiceLineValues[]; expenses: InvoiceExpenseValues[]; refunds: InvoiceExpenseValues[] }) {
  const po = round(values.lines.reduce((sum, line) => sum + poLineAmount(line), 0))
  const invoice = round(values.lines.reduce((sum, line) => sum + lineAmount(line), 0))
  const expenses = round(values.expenses.reduce((sum, expense) => sum + number(expense.amount), 0))
  const refunds = 0 - round(values.refunds.reduce((sum, refund) => sum + Math.abs(number(refund.amount)), 0))
  return { po, invoice, expenses, refunds, amount: round(invoice + expenses + refunds) }
}

/** A new invoice starts as the PO: every SKU at the ordered quantity and rate. */
export const linesFromPurchaseOrder = (po: PurchaseOrderDetail): InvoiceLineValues[] =>
  po.lines.map((line) => ({
    productId: line.product.id,
    ref: line.product.pid,
    label: line.product.variantName ?? line.product.name,
    poUnits: line.unitsOrdered,
    poUnitPrice: line.unitPrice ?? 0,
    units: String(line.unitsOrdered),
    unitPrice: line.unitPrice !== null ? String(line.unitPrice) : '',
    costCenterId: '',
  }))

/** A new invoice starts from the chosen batches' final packaging lists: their SKUs at the units still to invoice, at the PO's rates. */
export const linesFromBatches = (po: PurchaseOrderDetail, batches: InvoiceableBatch[]): InvoiceLineValues[] => {
  const units = new Map<number, number>()
  batches.forEach((batch) => batch.lines.forEach((line) => units.set(line.productId, (units.get(line.productId) ?? 0) + line.units)))
  return linesFromPurchaseOrder(po)
    .filter((line) => units.has(line.productId))
    .map((line) => ({ ...line, units: String(units.get(line.productId)) }))
}

/** "x units from n final packaging lists": what is left to invoice from the batch. */
export const batchSummary = (batch: InvoiceableBatch): string => {
  const units = batch.lines.reduce((sum, line) => sum + line.units, 0)
  return `${units.toLocaleString('en-CA')} units from ${batch.plNos.length} final packaging ${batch.plNos.length === 1 ? 'list' : 'lists'}`
}

/** A SKU added on the invoice itself: nothing ordered, quantity and rate typed. */
export const lineFromProduct = (product: PoProduct): InvoiceLineValues => ({
  productId: product.id,
  ref: product.ref,
  label: product.variantName ?? product.name,
  poUnits: 0,
  poUnitPrice: 0,
  units: '',
  unitPrice: '',
  costCenterId: '',
})

const costCenterOf = (row: { costCenter: { id: number } | null }, fallback: { id: number } | null): string => String(row.costCenter?.id ?? fallback?.id ?? '')

export const linesFromInvoice = (detail: PurchaseInvoiceDetail): InvoiceLineValues[] =>
  detail.lines.map((line) => ({
    productId: line.product.id,
    ref: line.product.pid,
    label: line.product.label,
    poUnits: line.po.units,
    poUnitPrice: line.po.unitPrice,
    units: String(line.units),
    unitPrice: String(line.unitPrice),
    // Invoices raised before per-item booking: the invoice's own expense
    costCenterId: costCenterOf(line, detail.costCenter),
  }))

/** The saved additional expenses, or (`refunds`) the refunds / returns, which the form shows as plain amounts. */
export const expensesFromInvoice = (detail: PurchaseInvoiceDetail, refunds = false): InvoiceExpenseValues[] =>
  (refunds ? detail.refunds : detail.expenses).map((expense) => ({ name: expense.name, remarks: expense.remarks ?? '', amount: String(refunds ? Math.abs(expense.amount) : expense.amount), costCenterId: costCenterOf(expense, detail.costCenter) }))

/** JSON body for PATCH (and, as form fields, for POST). */
export function toUpdateBody(values: PurchaseInvoiceFormValues): Omit<PurchaseInvoiceBody, 'carriedDocumentIds'> {
  return {
    partnerId: Number(values.partnerId),
    invoiceNo: values.invoiceNo.trim(),
    invoiceDate: values.invoiceDate,
    marketplaceId: values.marketplaceId ? Number(values.marketplaceId) : null,
    currency: values.currency,
    remarks: values.remarks.trim() || null,
    lines: values.lines.map((line) => ({ productId: line.productId, units: Number(line.units), unitPrice: parseAmount(line.unitPrice), costCenterId: Number(line.costCenterId) })),
    expenses: [
      ...values.expenses.map((expense) => ({ expense, amount: parseAmount(expense.amount) })),
      ...values.refunds.map((refund) => ({ expense: refund, amount: -Math.abs(parseAmount(refund.amount)) })),
    ].map(({ expense, amount }) => ({ name: expense.name.trim(), remarks: expense.remarks.trim() || null, amount, costCenterId: Number(expense.costCenterId) })),
  }
}

/** Multipart body for POST: the fields (lines and expenses as JSON), the PO (none for a bill), the documents carried from it and new uploads. */
export function toCreateFormData(values: PurchaseInvoiceFormValues, purchaseOrderId: number | null, carriedDocumentIds: string[], files: File[]): FormData {
  const body = new FormData()
  if (purchaseOrderId !== null) body.append('purchaseOrderId', String(purchaseOrderId))
  Object.entries(toUpdateBody(values)).forEach(([key, value]) => {
    if (value === null) return
    body.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
  })
  body.append('carriedDocumentIds', carriedDocumentIds.join(','))
  files.forEach((file) => body.append('documents', file))
  return body
}
