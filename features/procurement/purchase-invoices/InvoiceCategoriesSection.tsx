'use client'

import React from 'react'
import { Control, FieldErrors, UseFormRegister, useFieldArray, useWatch } from 'react-hook-form'
import { Button } from '@/design-system/buttons'
import { Input } from '@/design-system/inputs'
import { AmountInput } from '@/features/finance/shared/AmountInput'
import { CostCenterField, type CostCenterSource } from '@/features/finance/shared/CostCenterSelect'
import { FormSection as Section } from '@/features/finance/shared/FormSection'
import { GstRateField } from '@/features/finance/shared/GstFields'
import { MAX_EXPENSES, PurchaseInvoiceFormValues, emptyCategory, registerNumber } from './schema'
import type { InvoiceGst } from './useInvoiceGst'

interface InvoiceCategoriesSectionProps {
  control: Control<PurchaseInvoiceFormValues>
  register: UseFormRegister<PurchaseInvoiceFormValues>
  errors: FieldErrors<PurchaseInvoiceFormValues>
  costCenters: CostCenterSource
  gst: InvoiceGst
}

const COLS = 'sm:grid-cols-[2fr_1.2fr_1.2fr_2.5fr_auto]'

/** Optional amounts booked straight to an expense, each with its own GST: Add appends a row, up to MAX_EXPENSES. */
export const InvoiceCategoriesSection: React.FC<InvoiceCategoriesSectionProps> = ({ control, register, errors, costCenters, gst }) => {
  const { fields, append, remove } = useFieldArray({ control, name: 'categories', keyName: 'key' })
  const rows = useWatch({ control, name: 'categories' }) ?? []
  const full = fields.length >= MAX_EXPENSES

  return (
    <Section title="Category Details" note={`optional, up to ${MAX_EXPENSES}`}>
      {fields.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className={`hidden gap-2 px-1 text-xs font-medium text-text-muted sm:grid ${COLS}`}>
            <span>Amount</span>
            <span>GST %</span>
            <span>GST amount</span>
            <span>Expense</span>
            <span className="w-8" />
          </div>
          {fields.map((field, index) => {
            const rowErrors = errors.categories?.[index]
            const row = rows[index] ?? field
            return (
              <div key={field.key} className={`grid gap-2 sm:items-start ${COLS}`}>
                <div>
                  <Input aria-label="Category amount" inputMode="decimal" placeholder="0.00" className="rounded-lg text-right" {...registerNumber(register, `categories.${index}.amount`)} />
                  {rowErrors?.amount && <p className="mt-1 text-xs text-danger-600">{rowErrors.amount.message}</p>}
                </div>
                <GstRateField id={`categories.${index}.gstRateId`} label="GST %" labelClassName="sm:sr-only" applies={gst.applies} value={row.gstRateId} error={rowErrors?.gstRateId?.message} onChange={(rateId) => gst.pickRate('categories', index, rateId)} />
                <AmountInput aria-label="Category GST amount" placeholder={gst.applies ? '0.00' : '—'} disabled={!gst.applies} className="rounded-lg text-right" value={row.gstAmount} onValueChange={(text) => gst.typeGst('categories', index, text)} />
                <div>
                  <CostCenterField control={control} name={`categories.${index}.costCenterId`} id={`categories.${index}.costCenterId`} {...costCenters} />
                  {rowErrors?.costCenterId && <p className="mt-1 text-xs text-danger-600">{rowErrors.costCenterId.message}</p>}
                </div>
                <button type="button" aria-label={`Remove category detail ${index + 1}`} onClick={() => remove(index)} className="h-10 w-8 rounded-lg text-lg text-text-subtle hover:bg-secondary-100 hover:text-danger-600">
                  ×
                </button>
              </div>
            )
          })}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" disabled={full} onClick={() => append({ ...emptyCategory, gstRateId: gst.applies ? gst.onlyRateId : '' })}>
        + Add
      </Button>
      {full && <span className="ml-2 text-xs text-text-muted">Limit of {MAX_EXPENSES} reached</span>}
    </Section>
  )
}
