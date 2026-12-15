'use client'

import { MentionField } from '@/components/mention-textarea/MentionField'
import React from 'react'
import { Control, FieldErrors, UseFormRegister, useFieldArray, useWatch } from 'react-hook-form'
import { Button } from '@/design-system/buttons'
import { Input } from '@/design-system/inputs'
import { CostCenterField, type CostCenterSource } from '@/features/finance/shared/CostCenterSelect'
import { FormSection as Section } from '@/features/finance/shared/FormSection'
import { formatMoney } from '@/features/finance/shared/format'
import { useGstRates } from '@/features/finance/shared/GstFields'
import { MAX_EXPENSES, PurchaseInvoiceFormValues, emptyExpense, invoiceTotals, registerNumber } from './schema'

interface InvoiceExpensesSectionProps {
  /** `refunds` is the same list for refunds / returns: typed as plain amounts, always saved negative. */
  kind?: 'expenses' | 'refunds'
  control: Control<PurchaseInvoiceFormValues>
  register: UseFormRegister<PurchaseInvoiceFormValues>
  errors: FieldErrors<PurchaseInvoiceFormValues>
  /** Each expense is booked to its own expense category. */
  costCenters: CostCenterSource
}

const COLS = 'sm:grid-cols-[2fr_2fr_1fr_2fr_auto]'

/** Charges on top of the goods (poly bags, labels...): Add appends a row of name, remarks, price and expense, up to MAX_EXPENSES. */
export const InvoiceExpensesSection: React.FC<InvoiceExpensesSectionProps> = ({ kind = 'expenses', control, register, errors, costCenters }) => {
  const refund = kind === 'refunds'
  const { fields, append, remove } = useFieldArray({ control, name: kind, keyName: 'key' })
  const noun = refund ? 'refund' : 'expense'
  const full = fields.length >= MAX_EXPENSES

  return (
    <Section title={refund ? 'Refund / Return' : 'Additional expenses'} note={`optional, up to ${MAX_EXPENSES}`}>
      {fields.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className={`hidden gap-2 px-1 text-xs font-medium text-text-muted sm:grid ${COLS}`}>
            <span>Name</span>
            <span>Remarks</span>
            <span>Price</span>
            <span>Expense</span>
            <span className="w-8" />
          </div>
          {fields.map((field, index) => {
            const rowErrors = errors[kind]?.[index]
            return (
              <div key={field.key} className={`grid gap-2 sm:items-start ${COLS}`}>
                <div>
                  <Input aria-label={`${refund ? 'Refund' : 'Expense'} name`} placeholder={refund ? 'Damaged goods' : 'Poly bags'} className="rounded-lg" {...register(`${kind}.${index}.name`)} />
                  {rowErrors?.name && <p className="mt-1 text-xs text-danger-600">{rowErrors.name.message}</p>}
                </div>
                <div>
                  <MentionField control={control} name={`${kind}.${index}.remarks`} scope="purchase-invoice" aria-label="Expense remarks" rows={1} placeholder="Remarks" className="rounded-lg" />
                  {rowErrors?.remarks && <p className="mt-1 text-xs text-danger-600">{rowErrors.remarks.message}</p>}
                </div>
                <div className="relative">
                  {refund && <span className="pointer-events-none absolute left-3 top-2.5 text-text-muted">−</span>}
                  <Input aria-label={`${refund ? 'Refund' : 'Expense'} price`} inputMode="decimal" placeholder="0.00" className={refund ? 'rounded-lg pl-7' : 'rounded-lg'} {...registerNumber(register, `${kind}.${index}.amount`)} />
                  {rowErrors?.amount && <p className="mt-1 text-xs text-danger-600">{rowErrors.amount.message}</p>}
                </div>
                <div>
                  <CostCenterField control={control} name={`${kind}.${index}.costCenterId`} id={`${kind}.${index}.costCenterId`} {...costCenters} />
                  {rowErrors?.costCenterId && <p className="mt-1 text-xs text-danger-600">{rowErrors.costCenterId.message}</p>}
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${noun} ${index + 1}`}
                  onClick={() => remove(index)}
                  className="h-10 w-8 rounded-lg text-lg text-text-subtle hover:bg-secondary-100 hover:text-danger-600"
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" disabled={full} onClick={() => append(emptyExpense)}>
        + Add
      </Button>
      {full && <span className="ml-2 text-xs text-text-muted">Limit of {MAX_EXPENSES} reached</span>}
    </Section>
  )
}

/** The invoice's own total, apart from the lists above: goods, additional expenses, refunds / returns and what the invoice comes to. */
export const InvoiceTotalsSection: React.FC<{ control: Control<PurchaseInvoiceFormValues>; currency: string }> = ({ control, currency }) => {
  const lines = useWatch({ control, name: 'lines' }) ?? []
  const expenses = useWatch({ control, name: 'expenses' }) ?? []
  const refunds = useWatch({ control, name: 'refunds' }) ?? []
  const categories = useWatch({ control, name: 'categories' }) ?? []
  const gstType = useWatch({ control, name: 'gstType' })
  const { rates } = useGstRates()
  const totals = invoiceTotals({ lines, expenses, refunds, categories, gstType }, rates)

  return (
    <Section title="Invoice total">
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between text-text-secondary">
          <dt>Invoiced items</dt>
          <dd className="tabular-nums">{formatMoney(totals.invoice)}</dd>
        </div>
        {categories.length > 0 && (
          <div className="flex justify-between text-text-secondary">
            <dt>Category details</dt>
            <dd className="tabular-nums">{formatMoney(totals.categories)}</dd>
          </div>
        )}
        {gstType !== 'NOT_APPLICABLE' && (
          <div className="flex justify-between text-text-secondary">
            <dt>{gstType === 'INCLUSIVE' ? 'GST (included)' : 'GST'}</dt>
            <dd className="tabular-nums">{formatMoney(totals.gst)}</dd>
          </div>
        )}
        <div className="flex justify-between text-text-secondary">
          <dt>Additional expenses</dt>
          <dd className="tabular-nums">{formatMoney(totals.expenses)}</dd>
        </div>
        <div className="flex justify-between text-text-secondary">
          <dt>Refund / Return</dt>
          <dd className="tabular-nums">{formatMoney(totals.refunds)}</dd>
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-text-primary">
          <dt>Invoice total</dt>
          <dd className="tabular-nums">
            {currency} {formatMoney(totals.amount)}
          </dd>
        </div>
      </dl>
    </Section>
  )
}
