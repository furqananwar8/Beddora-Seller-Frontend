import { useEffect } from 'react'
import { Control, UseFormSetValue, useWatch } from 'react-hook-form'
import { formatMoney } from '@/features/finance/shared/format'
import { distributeGst } from '@/features/finance/shared/gst'
import { useGstRates } from '@/features/finance/shared/GstFields'
import type { GstType } from '@/services/api/finance.api'
import { parseAmount } from '@/features/finance/payment-requests/schema'
import { PurchaseInvoiceFormValues, autoGstText, gstInputsOf, lineAmount } from './schema'

/** The rows that carry a GST % and GST amount: the items, then the category details. */
export type GstRows = 'lines' | 'categories'

/** What the sections need to show and edit GST: the one place that keeps each row's GST in step with its amount, % and the invoice's GST type. */
export function useInvoiceGst(control: Control<PurchaseInvoiceFormValues>, setValue: UseFormSetValue<PurchaseInvoiceFormValues>) {
  const gstType = useWatch({ control, name: 'gstType' })
  const lines = useWatch({ control, name: 'lines' }) ?? []
  const categories = useWatch({ control, name: 'categories' }) ?? []
  const { rates, onlyRateId } = useGstRates()
  const applies = gstType !== 'NOT_APPLICABLE'
  const options = { shouldDirty: true, shouldValidate: true }

  const rateOf = (rateId: string) => rates.find((rate) => String(rate.id) === rateId)?.rate ?? null

  // Until typed over, each row's GST follows its amount, % and the GST type
  useEffect(() => {
    const sync = (rows: GstRows, list: Array<{ gstRateId: string; gstAmount: string; gstManual: boolean }>) =>
      list.forEach((row, index) => {
        if (row.gstManual) return
        const want = autoGstText(rows === 'lines' ? lineAmount(lines[index]) : parseAmount(categories[index]?.amount ?? '') || 0, rateOf(row.gstRateId), gstType)
        if (row.gstAmount !== want) setValue(`${rows}.${index}.gstAmount`, want)
      })
    sync('lines', lines)
    sync('categories', categories)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, categories, rates, gstType])

  /** How GST applies is the invoice's; each row keeps (or starts with) its own %. */
  const changeType = (next: GstType) => {
    setValue('gstType', next, options)
    lines.forEach((row, index) => {
      setValue(`lines.${index}.gstRateId`, next === 'NOT_APPLICABLE' ? '' : row.gstRateId || onlyRateId, { shouldDirty: true })
      setValue(`lines.${index}.gstManual`, false)
    })
    categories.forEach((row, index) => {
      setValue(`categories.${index}.gstRateId`, next === 'NOT_APPLICABLE' ? '' : row.gstRateId || onlyRateId, { shouldDirty: true })
      setValue(`categories.${index}.gstManual`, false)
    })
  }

  const pickRate = (rows: GstRows, index: number, rateId: string) => {
    setValue(`${rows}.${index}.gstRateId`, rateId, options)
    setValue(`${rows}.${index}.gstManual`, false)
  }

  const typeGst = (rows: GstRows, index: number, text: string) => {
    setValue(`${rows}.${index}.gstAmount`, text, options)
    // Emptied again: back to working it out
    setValue(`${rows}.${index}.gstManual`, text.trim() !== '')
  }

  /** A total GST typed in is spread over the rows, which then hold it as typed. */
  const typeTotal = (text: string) => {
    const shares = distributeGst(parseAmount(text) || 0, gstInputsOf({ gstType, lines, categories }, rates), gstType)
    shares.forEach((share, position) => {
      const rows: GstRows = position < lines.length ? 'lines' : 'categories'
      const index = rows === 'lines' ? position : position - lines.length
      setValue(`${rows}.${index}.gstAmount`, formatMoney(share), options)
      setValue(`${rows}.${index}.gstManual`, true)
    })
  }

  return { type: gstType, applies, rates, onlyRateId, changeType, pickRate, typeGst, typeTotal }
}

export type InvoiceGst = ReturnType<typeof useInvoiceGst>
