'use client'

import React from 'react'
import { UseFormReturn, useFieldArray, useWatch } from 'react-hook-form'
import { CellField } from '@/components/form-field/CellField'
import { fieldClass } from '@/components/form-field/FormField'
import { NumericInput } from '@/components/form-field/NumericInput'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards/Card'
import { ProductPicker } from '@/features/procurement/shared/ProductPicker'
import type { PoProduct } from '@/services/api/procurement.api'
import { lineTotal, money, type DispatchFormValues } from './dispatchSchema'

const HEAD = 'px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-text-muted'
const CELL = 'px-3 py-2 text-center align-middle'

interface DispatchLinesSectionProps {
  form: UseFormReturn<DispatchFormValues>
  readOnly: boolean
}

/** Pick products (several at once), then type each one's quantity and unit cost; totals follow. */
export const DispatchLinesSection: React.FC<DispatchLinesSectionProps> = ({ form, readOnly }) => {
  const {
    control,
    register,
    formState: { errors },
  } = form
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' })
  const lines = useWatch({ control, name: 'lines' })
  const currency = useWatch({ control, name: 'currency' })

  // The picker reports the whole selection: keep the lines already typed, add the new ones, drop the unticked
  const syncPicked = (picked: PoProduct[]) => {
    const ids = new Set(picked.map((product) => product.id))
    for (let index = fields.length - 1; index >= 0; index -= 1) if (!ids.has(fields[index].productId)) remove(index)
    const have = new Set(fields.map((field) => field.productId))
    picked.filter((product) => !have.has(product.id)).forEach((product) => append({ productId: product.id, sku: product.ref, productName: product.variantName ?? product.name, quantity: '', unitCost: '' }))
  }

  const grandTotal = (lines ?? []).reduce((sum, line) => sum + lineTotal(line), 0)
  const grandQuantity = (lines ?? []).reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
  const linesError = typeof errors.lines?.message === 'string' ? errors.lines.message : errors.lines?.root?.message

  return (
    <Card>
      <CardHeader>
        <CardTitle>Products</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!readOnly && (
          // The picker only reads `id`, `ref` and the names of what is already on the form
          <ProductPicker id="dispatch-products" selected={fields.map((field) => ({ id: field.productId, ref: field.sku, name: field.productName, variantName: null }) as PoProduct)} onChange={syncPicked} variantsOnly />
        )}
        {linesError && <p className="text-sm text-danger-600">{linesError}</p>}

        {fields.length > 0 && (
          <div className="-mx-4 ds-scroll-x sm:mx-0 sm:rounded-lg sm:border sm:border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-secondary-50">
                <tr>
                  <th className={HEAD}>SKU</th>
                  <th className={HEAD}>Product name</th>
                  <th className={HEAD}>Dispatch quantity</th>
                  <th className={HEAD}>Unit cost{currency ? ` (${currency})` : ''}</th>
                  <th className={HEAD}>Total cost</th>
                  {!readOnly && <th className="w-10" aria-label="Remove" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {fields.map((field, index) => {
                  const lineErrors = errors.lines?.[index]
                  return (
                    <tr key={field.id}>
                      <td className={`${CELL} font-mono text-xs`}>{field.sku}</td>
                      <td className={CELL}>{field.productName}</td>
                      <td className={`${CELL} w-40`}>
                        <CellField error={lineErrors?.quantity?.message}>
                          <NumericInput aria-label={`Quantity of ${field.sku}`} disabled={readOnly} className={`${fieldClass(lineErrors?.quantity?.message)} text-center`} {...register(`lines.${index}.quantity`)} />
                        </CellField>
                      </td>
                      <td className={`${CELL} w-40`}>
                        <CellField error={lineErrors?.unitCost?.message}>
                          <NumericInput decimal aria-label={`Unit cost of ${field.sku}`} disabled={readOnly} className={`${fieldClass(lineErrors?.unitCost?.message)} text-center`} {...register(`lines.${index}.unitCost`)} />
                        </CellField>
                      </td>
                      <td className={`${CELL} whitespace-nowrap font-medium tabular-nums`}>{money(lineTotal(lines?.[index] ?? field))}</td>
                      {!readOnly && (
                        <td className={CELL}>
                          <button type="button" aria-label={`Remove ${field.sku}`} onClick={() => remove(index)} className="rounded-md p-1 text-text-muted hover:bg-secondary-100 hover:text-danger-600">
                            ✕
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="bg-secondary-50 font-semibold">
                <tr>
                  <td className={`${CELL} text-left`} colSpan={2}>
                    Total
                  </td>
                  <td className={`${CELL} tabular-nums`}>{grandQuantity.toLocaleString('en-CA')}</td>
                  <td />
                  <td className={`${CELL} whitespace-nowrap tabular-nums`}>
                    {currency} {money(grandTotal)}
                  </td>
                  {!readOnly && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
