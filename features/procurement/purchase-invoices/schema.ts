import type { ChangeEvent } from 'react'
import type { Path, UseFormRegister } from 'react-hook-form'
import { z } from 'zod'
import { parseAmount } from '@/features/finance/payment-requests/schema'
import { splitGst, type GstInput } from '@/features/finance/shared/gst'
import { formatMoney } from '@/features/finance/shared/format'
import type { GstRate, GstType } from '@/services/api/finance.api'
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

/** The GST % picked for a row and its GST amount (typed over when `gstManual`, worked out from the % otherwise). */
const gstFields = { gstRateId: z.string(), gstAmount: z.string(), gstManual: z.boolean() }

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
  ...gstFields,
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

/** An optional amount booked to an expense on its own, with its own GST. */
const categorySchema = z.object({
  amount: z
    .string()
    .refine(isMoney, 'Enter an amount')
    .refine((value) => parseAmount(value) > 0, 'Must be greater than zero'),
  costCenterId,
  ...gstFields,
})

export type InvoiceCategoryValues = z.infer<typeof categorySchema>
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
    gstType: z.enum(['INCLUSIVE', 'EXCLUSIVE', 'NOT_APPLICABLE']),
    lines: z.array(lineSchema),
    categories: z.array(categorySchema).max(MAX_EXPENSES, `Up to ${MAX_EXPENSES} category details`),
    expenses: z.array(expenseSchema).max(MAX_EXPENSES, `Up to ${MAX_EXPENSES} additional expenses`),
    refunds: z.array(refundSchema).max(MAX_EXPENSES, `Up to ${MAX_EXPENSES} refunds / returns`),
  })
  .superRefine((values, ctx) => {
    if (invoiceTotals(values).amount <= 0) ctx.addIssue({ code: 'custom', path: ['lines'], message: 'The invoice total must be greater than zero' })
    // With GST every item and category detail picks its %
    if (values.gstType === 'NOT_APPLICABLE') return
    values.lines.forEach((row, index) => row.gstRateId || ctx.addIssue({ code: 'custom', path: ['lines', index, 'gstRateId'], message: 'Choose a GST %' }))
    values.categories.forEach((row, index) => row.gstRateId || ctx.addIssue({ code: 'custom', path: ['categories', index, 'gstRateId'], message: 'Choose a GST %' }))
  })

export type PurchaseInvoiceFormValues = z.infer<typeof purchaseInvoiceSchema>

export const emptyExpense: InvoiceExpenseValues = { name: '', remarks: '', amount: '', costCenterId: '' }
const noGst = { gstRateId: '', gstAmount: '', gstManual: false }
export const emptyCategory: InvoiceCategoryValues = { amount: '', costCenterId: '', gstRateId: '', gstAmount: '', gstManual: false }

export const emptyFormValues: PurchaseInvoiceFormValues = {
  partnerId: '',
  invoiceNo: '',
  invoiceDate: '',
  marketplaceId: '',
  currency: '',
  remarks: '',
  gstType: 'NOT_APPLICABLE',
  lines: [],
  categories: [],
  expenses: [],
  refunds: [],
}

const round = (value: number) => Math.round(value * 100) / 100
/** Unparsable while typing counts as 0, so totals stay live. */
const number = (value: string) => (Number.isFinite(parseAmount(value)) ? parseAmount(value) : 0)

export const lineAmount = (line: Pick<InvoiceLineValues, 'units' | 'unitPrice'>) => round(number(line.units) * number(line.unitPrice))
export const poLineAmount = (line: Pick<InvoiceLineValues, 'poUnits' | 'poUnitPrice'>) => round(line.poUnits * line.poUnitPrice)

type GstRow = Pick<InvoiceLineValues, 'gstRateId' | 'gstAmount' | 'gstManual'>

/** What each item then category detail was entered as, with its GST % (and the GST typed over it), for the GST split. */
export const gstInputsOf = (values: { gstType: GstType; lines: InvoiceLineValues[]; categories: InvoiceCategoryValues[] }, rates: GstRate[]): GstInput[] => {
  const applies = values.gstType !== 'NOT_APPLICABLE'
  const input = (amount: number, row: GstRow): GstInput => ({
    amount,
    rate: applies ? (rates.find((rate) => String(rate.id) === row.gstRateId)?.rate ?? null) : null,
    gstAmount: applies && row.gstManual ? number(row.gstAmount) : null,
  })
  return [...values.lines.map((line) => input(lineAmount(line), line)), ...values.categories.map((category) => input(number(category.amount), category))]
}

/** The GST a row works out to from its % alone (what its GST field shows until typed over); '' when none applies. */
export const autoGstText = (amount: number, rate: number | null, type: GstType): string => (type === 'NOT_APPLICABLE' || amount <= 0 ? '' : formatMoney(splitGst([{ amount, rate }], type).gst))

/**
 * PO total, invoiced goods, category details, the GST on both, expenses and the invoice amount, as the server works it out:
 * exclusive GST is added on top, inclusive GST is inside the amounts (so what is paid is less it).
 */
export function invoiceTotals(values: { lines: InvoiceLineValues[]; expenses: InvoiceExpenseValues[]; refunds: InvoiceExpenseValues[]; gstType?: GstType; categories?: InvoiceCategoryValues[] }, rates: GstRate[] = []) {
  const gstType = values.gstType ?? 'NOT_APPLICABLE'
  const categories = values.categories ?? []
  const po = round(values.lines.reduce((sum, line) => sum + poLineAmount(line), 0))
  const invoice = round(values.lines.reduce((sum, line) => sum + lineAmount(line), 0))
  const categoriesTotal = round(categories.reduce((sum, category) => sum + number(category.amount), 0))
  const split = splitGst(gstInputsOf({ gstType, lines: values.lines, categories }, rates), gstType)
  const expenses = round(values.expenses.reduce((sum, expense) => sum + number(expense.amount), 0))
  const refunds = 0 - round(values.refunds.reduce((sum, refund) => sum + Math.abs(number(refund.amount)), 0))
  return { po, invoice, categories: categoriesTotal, gst: split.gst, expenses, refunds, amount: round(split.total + expenses + refunds) }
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
    ...noGst,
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
  ...noGst,
})

const costCenterOf = (row: { costCenter: { id: number } | null }, fallback: { id: number } | null): string => String(row.costCenter?.id ?? fallback?.id ?? '')

/** A saved row's GST as the form holds it: the % picked, and the GST typed over only when it is not what the % gives. */
const gstOfSaved = (amount: number, gst: { rateId: number | null; rate: number | null; amount: number }, type: GstType) => {
  const stored = type === 'NOT_APPLICABLE' ? '' : formatMoney(gst.amount)
  return { gstRateId: gst.rateId ? String(gst.rateId) : '', gstAmount: stored, gstManual: stored !== autoGstText(amount, gst.rate, type) }
}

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
    ...gstOfSaved(line.amount, line.gst, detail.gstType),
  }))

export const categoriesFromInvoice = (detail: PurchaseInvoiceDetail): InvoiceCategoryValues[] =>
  detail.categories.map((row) => ({ amount: String(row.amount), costCenterId: costCenterOf(row, null), ...gstOfSaved(row.amount, row.gst, detail.gstType) }))

/** The saved additional expenses, or (`refunds`) the refunds / returns, which the form shows as plain amounts. */
export const expensesFromInvoice = (detail: PurchaseInvoiceDetail, refunds = false): InvoiceExpenseValues[] =>
  (refunds ? detail.refunds : detail.expenses).map((expense) => ({ name: expense.name, remarks: expense.remarks ?? '', amount: String(refunds ? Math.abs(expense.amount) : expense.amount), costCenterId: costCenterOf(expense, detail.costCenter) }))

/** The rate picked and the GST typed over it (null: worked out on the server), or nothing without GST. */
const gstOf = (type: GstType, row: GstRow) =>
  type === 'NOT_APPLICABLE' ? { gstRateId: null, gstAmount: null } : { gstRateId: Number(row.gstRateId), gstAmount: row.gstManual ? parseAmount(row.gstAmount) : null }

/** JSON body for PATCH (and, as form fields, for POST). */
export function toUpdateBody(values: PurchaseInvoiceFormValues): Omit<PurchaseInvoiceBody, 'carriedDocumentIds'> {
  return {
    partnerId: Number(values.partnerId),
    invoiceNo: values.invoiceNo.trim(),
    invoiceDate: values.invoiceDate,
    marketplaceId: values.marketplaceId ? Number(values.marketplaceId) : null,
    currency: values.currency,
    remarks: values.remarks.trim() || null,
    gstType: values.gstType,
    lines: values.lines.map((line) => ({ productId: line.productId, units: Number(line.units), unitPrice: parseAmount(line.unitPrice), costCenterId: Number(line.costCenterId), ...gstOf(values.gstType, line) })),
    categories: values.categories.map((row) => ({ amount: parseAmount(row.amount), costCenterId: Number(row.costCenterId), ...gstOf(values.gstType, row) })),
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
