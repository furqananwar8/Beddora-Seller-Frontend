'use client'

import React, { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { NumericInput } from '@/components/form-field/NumericInput'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useGetLaunchPlanQuery, useSaveLaunchPlanMutation } from '@/services/api/poForecast.api'

const positive = (label: string) => z.string().refine((v) => Number(v) > 0, `${label} must be above 0`)
const optional = z.string().refine((v) => v === '' || Number(v) >= 0, 'Enter a number')
const schema = z.object({
  competitor: z.string().max(120),
  compPrice: optional,
  compSales: optional,
  price: positive('Our selling price'),
  salesPerMonth: positive('Expected sales'),
  fbaFee: positive('FBA fee'),
  marketingPct: z.string().refine((v) => v !== '' && Number(v) >= 0 && Number(v) <= 100, 'Marketing must be 0 to 100'),
})
type Values = z.infer<typeof schema>

const EMPTY: Values = { competitor: '', compPrice: '', compSales: '', price: '', salesPerMonth: '', fbaFee: '', marketingPct: '15' }

interface LaunchPlanModalProps {
  /** The product to plan; the modal is closed while this is null. */
  productId: number | null
  onClose: () => void
}

/** What a SKU with no sales history is expected to sell for. Only "our" fields drive the forecast; the competitor's inform the reader. */
export const LaunchPlanModal: React.FC<LaunchPlanModalProps> = ({ productId, onClose }) => {
  const { success, failure } = useApiFeedback()
  const { data: plan } = useGetLaunchPlanQuery(productId ?? 0, { skip: productId === null })
  const [save, { isLoading }] = useSaveLaunchPlanMutation()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: EMPTY })

  useEffect(() => {
    reset(plan ? { competitor: plan.competitor ?? '', compPrice: plan.compPrice ?? '', compSales: plan.compSales?.toString() ?? '', price: plan.price, salesPerMonth: String(plan.salesPerMonth), fbaFee: plan.fbaFee, marketingPct: plan.marketingPct } : EMPTY)
  }, [plan, productId, reset])

  const submit = handleSubmit(async (v) => {
    if (productId === null) return
    try {
      await save({ productId, body: { competitor: v.competitor || null, compPrice: v.compPrice === '' ? null : Number(v.compPrice), compSales: v.compSales === '' ? null : Number(v.compSales), price: Number(v.price), salesPerMonth: Number(v.salesPerMonth), fbaFee: Number(v.fbaFee), marketingPct: Number(v.marketingPct) } }).unwrap()
      success('Launch plan saved')
      onClose()
    } catch (error) {
      failure(error, 'Could not save the launch plan')
    }
  })

  const num = (name: keyof Values, label: string, decimal = true, hint?: string) => (
    <FormField label={label} htmlFor={`lp-${name}`} error={errors[name]?.message} hint={hint}>
      <NumericInput id={`lp-${name}`} decimal={decimal} className={fieldClass(errors[name]?.message)} {...register(name)} />
    </FormField>
  )

  return (
    <Modal isOpen={productId !== null} onClose={onClose} title="Launch plan" size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-text-muted">For a SKU with no sales history. The forecast sells it at our price and expected sales; month 1 and 2 ramp up as set in the forecast settings.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Competitor (name or ASIN)" htmlFor="lp-competitor" error={errors.competitor?.message}>
            <input id="lp-competitor" autoComplete="off" className={fieldClass(errors.competitor?.message)} {...register('competitor')} />
          </FormField>
          {num('compPrice', 'Competitor price (CAD)')}
          {num('compSales', 'Competitor sales / month', false)}
          {num('price', 'Our selling price (CAD)')}
          {num('salesPerMonth', 'Our expected sales / month', false)}
          {num('marketingPct', 'Launch marketing % of sales')}
          {num('fbaFee', 'FBA fee / unit (CAD)')}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>Cancel</Button>
          <Button type="submit" isLoading={isLoading}>Save launch plan</Button>
        </div>
      </form>
    </Modal>
  )
}
