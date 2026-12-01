import { z } from 'zod'
import type { DispatchBody, DispatchDetail } from '@/services/api/stockDispatch.api'

const positiveInt = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1, `${label} must be a whole number of at least 1`)

const cost = z
  .string()
  .trim()
  .refine((value) => value !== '' && !Number.isNaN(Number(value)) && Number(value) >= 0, 'Enter a unit cost of 0 or more')

export const dispatchLineSchema = z.object({
  productId: z.number(),
  /** Shown in the table; the server holds the product itself. */
  sku: z.string(),
  productName: z.string(),
  quantity: positiveInt('Quantity'),
  unitCost: cost,
})

export const dispatchSchema = z.object({
  type: z.enum(['INTERCOMPANY_TRANSFER', 'WHOLESALE_B2B']),
  dispatchDate: z.string().min(1, 'Dispatch date is required'),
  warehouseId: z.string().min(1, 'Warehouse is required'),
  customerId: z.string().min(1, 'Customer is required'),
  currency: z.string().min(1, 'Currency is required'),
  poReference: z.string().trim().max(100, 'PO reference is too long'),
  country: z.string().max(2),
  province: z.string().max(10),
  city: z.string().trim().max(120, 'City is too long'),
  postalCode: z.string().trim().max(12, 'Postal code is too long'),
  address: z.string().trim().max(500, 'Address is too long'),
  status: z.enum(['PENDING_SHIPMENT', 'INTRANSIT', 'SHIPPED']),
  lines: z.array(dispatchLineSchema).min(1, 'Add at least one product'),
})

export type DispatchFormValues = z.infer<typeof dispatchSchema>
export type DispatchLineValues = z.infer<typeof dispatchLineSchema>

/** Fields the server may flag in its `issues`, so its messages land on the right input. */
export const DISPATCH_FIELDS = ['type', 'dispatchDate', 'warehouseId', 'customerId', 'currency', 'poReference', 'country', 'province', 'city', 'postalCode', 'address', 'status', 'lines'] as const

export const todayValue = (): string => new Date().toISOString().slice(0, 10)

export const emptyDispatchValues = (): DispatchFormValues => ({
  type: 'WHOLESALE_B2B',
  dispatchDate: todayValue(),
  warehouseId: '',
  customerId: '',
  currency: 'CAD',
  poReference: '',
  country: '',
  province: '',
  city: '',
  postalCode: '',
  address: '',
  status: 'PENDING_SHIPMENT',
  lines: [],
})

export const fromDetail = (dispatch: DispatchDetail): DispatchFormValues => ({
  type: dispatch.type,
  dispatchDate: dispatch.dispatchDate,
  warehouseId: String(dispatch.warehouse.id),
  customerId: String(dispatch.customer.id),
  currency: dispatch.currency,
  poReference: dispatch.poReference ?? '',
  country: dispatch.country ?? '',
  province: dispatch.province ?? '',
  city: dispatch.city ?? '',
  postalCode: dispatch.postalCode ?? '',
  address: dispatch.address ?? '',
  status: dispatch.status,
  lines: dispatch.lines.map((line) => ({ productId: line.productId, sku: line.sku ?? '', productName: line.productName, quantity: String(line.quantity), unitCost: String(line.unitCost) })),
})

const orNull = (value: string) => (value.trim() === '' ? null : value.trim())

/** The API body; `status` is sent only when editing, new dispatches always start pending. */
export const toBody = (values: DispatchFormValues, editing: boolean): DispatchBody => ({
  type: values.type,
  dispatchDate: values.dispatchDate,
  warehouseId: Number(values.warehouseId),
  customerId: Number(values.customerId),
  currency: values.currency,
  poReference: orNull(values.poReference),
  country: orNull(values.country),
  province: orNull(values.province),
  city: orNull(values.city),
  postalCode: orNull(values.postalCode),
  address: orNull(values.address),
  ...(editing && { status: values.status }),
  lines: values.lines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity), unitCost: Number(line.unitCost) })),
})

/** Quantity × unit cost for one line, 0 while either is not a number yet. */
export const lineTotal = (line: Pick<DispatchLineValues, 'quantity' | 'unitCost'>): number => {
  const total = Number(line.quantity) * Number(line.unitCost)
  return Number.isFinite(total) ? total : 0
}

export const money = (amount: number): string => amount.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
