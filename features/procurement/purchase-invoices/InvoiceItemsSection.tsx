'use client'

import React, { useState } from 'react'
import { Control, FieldErrors, UseFormRegister, useFieldArray, useWatch } from 'react-hook-form'
import { Button } from '@/design-system/buttons'
import { Input } from '@/design-system/inputs'
import { AmountInput } from '@/features/finance/shared/AmountInput'
import { GstRateField } from '@/features/finance/shared/GstFields'
import { Modal } from '@/design-system/modals'
import { CostCenterField, type CostCenterSource } from '@/features/finance/shared/CostCenterSelect'
import { FormSection as Section } from '@/features/finance/shared/FormSection'
import { formatMoney } from '@/features/finance/shared/format'
import { cn } from '@/utils/cn'
import type { PoProduct, ProductPlatform } from '@/services/api/procurement.api'
import { ProductPicker } from '../shared/ProductPicker'
import type { InvoiceGst } from './useInvoiceGst'
import { InvoiceLineValues, PurchaseInvoiceFormValues, invoiceTotals, lineAmount, lineFromProduct, poLineAmount, registerNumber } from './schema'

interface InvoiceItemsSectionProps {
  control: Control<PurchaseInvoiceFormValues>
  register: UseFormRegister<PurchaseInvoiceFormValues>
  errors: FieldErrors<PurchaseInvoiceFormValues>
  currency: string
  /** Shown on the right of the bars, like the PDF: the PO number and the supplier's invoice number. */
  poNo: string
  invoiceNo: string
  /** Each item is booked to its own expense. */
  costCenters: CostCenterSource
  /** The purchase order as ordered, for its modal: unaffected by items taken off this invoice. */
  poLines: InvoiceLineValues[]
  /** The PO's platform: only its products can be added. A bill has no PO, so any product. */
  platform?: ProductPlatform
  /** GST on each item: its % and amount, when the invoice has GST. */
  gst: InvoiceGst
}

const PO_COLS = 'grid grid-cols-[minmax(0,1fr)_90px_90px_110px] items-center gap-3'
/** With GST each item also shows its % and GST amount after the amount. */
const INVOICE_COLS = 'grid grid-cols-[minmax(0,1fr)_90px_90px_110px_minmax(180px,1fr)_28px] items-start gap-3'
const INVOICE_COLS_GST = 'grid grid-cols-[minmax(0,1fr)_90px_90px_110px_110px_110px_minmax(180px,1fr)_28px] items-start gap-3'
const NUM = 'text-right tabular-nums'
const qty = (value: number) => value.toLocaleString('en-CA')

/** A titled bar over each table, with a reference on its right (the PDF's yellow bars). */
const Bar: React.FC<{ title: string; reference?: string }> = ({ title, reference }) => (
  <div className="relative rounded-md bg-warning-100 px-3 py-1.5 text-center text-sm font-semibold text-text-primary">
    {title}
    {reference && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-text-secondary">{reference}</span>}
  </div>
)

const Head: React.FC<{ cols: string; withExpense?: boolean; withGst?: boolean }> = ({ cols, withExpense, withGst }) => (
  <div className={cn(cols, 'border-b border-border px-1 py-2 text-xs font-semibold uppercase tracking-wide text-text-muted')}>
    <span>Item</span>
    <span className={NUM}>Qty</span>
    <span className={NUM}>Rate</span>
    <span className={NUM}>Amount</span>
    {withGst && <span>GST %</span>}
    {withGst && <span className={NUM}>GST amount</span>}
    {withExpense && <span>Expense</span>}
    {withExpense && <span />}
  </div>
)

const ItemName: React.FC<{ line: Pick<InvoiceLineValues, 'ref' | 'label'> }> = ({ line }) => (
  <span className="min-w-0">
    <span className="mr-2 font-mono text-xs text-text-muted">{line.ref}</span>
    <span className="text-sm text-text-primary">{line.label}</span>
  </span>
)

/** The total under the Amount column, double-ruled as on the PDF. */
const Total: React.FC<{ cols: string; value: number; label: string }> = ({ cols, value, label }) => (
  <div className={cn(cols, 'px-1 pt-2')}>
    <span className="text-sm font-semibold text-text-primary">{label}</span>
    <span />
    <span />
    <span className={cn(NUM, 'border-y-[3px] border-double border-text-primary py-1 text-sm font-bold')}>{formatMoney(value)}</span>
  </div>
)

/** The purchase order as ordered (read only), shown on demand in a modal. */
const PurchaseOrderTable: React.FC<{ lines: InvoiceLineValues[]; poNo: string; currency: string }> = ({ lines, poNo, currency }) => (
  <div className="overflow-x-auto">
    <div className="min-w-[480px]">
      <Bar title="Purchase order" reference={poNo} />
      <Head cols={PO_COLS} />
      {lines.map((line) => (
        <div key={line.productId} className={cn(PO_COLS, 'border-b border-border/60 px-1 py-2.5')}>
          <ItemName line={line} />
          <span className={cn(NUM, 'text-sm')}>{qty(line.poUnits)}</span>
          <span className={cn(NUM, 'text-sm')}>{formatMoney(line.poUnitPrice)}</span>
          <span className={cn(NUM, 'text-sm')}>{formatMoney(poLineAmount(line))}</span>
        </div>
      ))}
      <Total cols={PO_COLS} value={invoiceTotals({ lines, expenses: [], refunds: [] }).po} label={`Total (${currency || '—'})`} />
    </div>
  </div>
)

/**
 * The invoice as the supplier billed it: quantity and rate start at the PO's and are changed when more or less
 * arrived or the price moved; each item is booked to an expense. The PO as ordered opens in a modal.
 */
export const InvoiceItemsSection: React.FC<InvoiceItemsSectionProps> = ({ control, register, errors, currency, poNo, invoiceNo, costCenters, poLines, platform, gst }) => {
  const [showPo, setShowPo] = useState(false)
  const { fields, remove, replace } = useFieldArray({ control, name: 'lines', keyName: 'key' })
  const lines = useWatch({ control, name: 'lines' }) ?? []
  const totals = invoiceTotals({ lines, expenses: [], refunds: [] })
  const cols = gst.applies ? INVOICE_COLS_GST : INVOICE_COLS
  const rowError = (index: number) => errors.lines?.[index]?.units?.message ?? errors.lines?.[index]?.unitPrice?.message ?? errors.lines?.[index]?.gstRateId?.message ?? errors.lines?.[index]?.costCenterId?.message

  // The picker only reads a product's id and name, which the form's rows carry
  const pickedProducts = lines.map((line) => ({ id: line.productId, ref: line.ref, name: line.label, variantName: null }) as PoProduct)
  /** Ticked products stay (with what was typed for them), new ones are added empty, unticked ones go. */
  const syncPicked = (products: PoProduct[]) => replace(products.map((product) => lines.find((line) => line.productId === product.id) ?? lineFromProduct(product)))

  return (
    <Section title="Items Details" note={poNo ? "the batches' final packaging list SKUs; enter what the supplier invoiced, add other SKUs, or remove an item to invoice it later" : 'the products billed; enter the quantity and rate of each'}>
      <div className="mb-3 flex flex-wrap items-start gap-3">
        <div className="min-w-[16rem] flex-1">
          <ProductPicker id="invoice-products" selected={pickedProducts} onChange={syncPicked} platform={platform} variantsOnly placeholder="Search SKU or name to add items" />
        </div>
        {poNo && (
          <Button type="button" variant="outline" size="sm" onClick={() => setShowPo(true)}>
            View purchase order
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <div className={gst.applies ? 'min-w-[980px]' : 'min-w-[760px]'}>
          <Bar title="Invoice" reference={invoiceNo.trim() || undefined} />
          <Head cols={cols} withExpense withGst={gst.applies} />
          {fields.map((field, index) => {
            const line = lines[index] ?? field
            const changed = line.units.trim() !== String(field.poUnits) || Number(line.unitPrice) !== field.poUnitPrice
            return (
              <div key={field.key} className={cn('border-b border-border/60 px-1 py-2', changed && 'bg-warning-50/60')}>
                <div className={cols}>
                  <span className="pt-2">
                    <ItemName line={field} />
                  </span>
                  <Input aria-label={`Invoiced quantity of ${field.ref}`} inputMode="numeric" autoComplete="off" className="h-9 rounded-lg text-right" {...registerNumber(register, `lines.${index}.units`, false)} />
                  <Input aria-label={`Invoiced rate of ${field.ref}`} inputMode="decimal" autoComplete="off" className="h-9 rounded-lg text-right" {...registerNumber(register, `lines.${index}.unitPrice`)} />
                  <span className={cn(NUM, 'pt-2 text-sm font-medium')}>{formatMoney(lineAmount(line))}</span>
                  {gst.applies && (
                    <>
                      <GstRateField id={`lines.${index}.gstRateId`} label="GST %" labelClassName="sr-only" applies value={line.gstRateId} error={errors.lines?.[index]?.gstRateId?.message} onChange={(rateId) => gst.pickRate('lines', index, rateId)} />
                      <AmountInput aria-label={`GST amount of ${field.ref}`} placeholder="0.00" className="h-9 rounded-lg text-right" value={line.gstAmount} onValueChange={(text) => gst.typeGst('lines', index, text)} />
                    </>
                  )}
                  <CostCenterField control={control} name={`lines.${index}.costCenterId`} id={`lines.${index}.costCenterId`} {...costCenters} />
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    title={`Remove ${field.ref} from this invoice${poNo ? " (its units stay on the batch for another invoice)" : ''}`}
                    aria-label={`Remove ${field.ref} from this invoice`}
                    className="mt-1.5 rounded p-1 text-text-muted hover:bg-danger-50 hover:text-danger-600"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                {rowError(index) && <p className="mt-1 text-right text-xs text-danger-600">{rowError(index)}</p>}
              </div>
            )
          })}
          <Total cols={cols} value={totals.invoice} label={`Total (${currency || '—'})`} />
        </div>
      </div>
      {typeof errors.lines?.message === 'string' && <p className="mt-2 text-sm text-danger-600">{errors.lines.message}</p>}

      <Modal isOpen={showPo} onClose={() => setShowPo(false)} title={`Purchase order ${poNo}`} size="lg" closeOnEscape closeOnBackdropClick>
        <PurchaseOrderTable lines={poLines} poNo={poNo} currency={currency} />
      </Modal>
    </Section>
  )
}
