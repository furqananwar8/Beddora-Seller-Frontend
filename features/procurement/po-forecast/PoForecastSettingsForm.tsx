'use client'

import React, { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormField, fieldClass } from '@/components/form-field/FormField'
import { NumericInput } from '@/components/form-field/NumericInput'
import { Button } from '@/design-system/buttons'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useGetPoForecastSettingsQuery, useSavePoForecastSettingsMutation, type PoForecastSettings } from '@/services/api/poForecast.api'

type Key = keyof PoForecastSettings
const FIELDS: { title: string; note: string; items: [Key, string, { max?: number; whole?: boolean }?][] }[] = [
  {
    title: 'Set by management',
    note: 'Company policy: a PO is recommended only when the return, the total profit and each SKU’s profit per unit all meet these.',
    items: [['minRoi', 'Target return (ROI %) to recommend approval', { max: 100 }], ['minProfit', 'Minimum total profit (CAD) to recommend approval'], ['minPerUnit', 'Minimum profit per unit (CAD), every SKU'], ['maxPay', 'Cash should come back within (days)', { whole: true }], ['r1', 'New SKU: month 1 sales % of expected', { max: 100 }], ['r2', 'New SKU: month 2 sales % of expected', { max: 100 }], ['bankCash', 'Bank cash today (CAD)']],
  },
  {
    title: 'Estimates',
    note: 'Used until the system holds the real figure. Each one is replaced as its source (containers, settlement, breakeven) is connected.',
    items: [
      ['lag', 'Amazon pays after (days)', { whole: true }], ['rts', 'Goods ready → shipped (days)', { whole: true }], ['transit', 'Shipped → Canada port (days)', { whole: true }], ['p2f', 'Port → selling on Amazon (days)', { whole: true }],
      ['fixedPerPo', 'Fixed cost per PO (CAD)'], ['freightPerCbm', 'Freight + clearing per CBM (CAD)'], ['dutyPct', 'Duty %', { max: 100 }], ['commissionPct', 'Amazon commission %', { max: 100 }],
      ['returnPct', 'Return rate %', { max: 100 }], ['marketingPct', 'Marketing % of sales', { max: 100 }], ['fbaFee', 'FBA fee / unit (CAD)'], ['fbaShip', 'Shipment to FBA / unit (CAD)'],
      ['storageRateOff', 'Storage per cu.ft / month, Jan–Sep'], ['storageRateOn', 'Storage per cu.ft / month, Oct–Dec'], ['taxPct', 'Income tax %', { max: 100 }],
    ],
  },
]
const KEYS = FIELDS.flatMap((f) => f.items.map(([k]) => k))

const numeric = z.string().refine((v) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0, 'Enter a number')
const schema = z.object(Object.fromEntries(KEYS.map((k) => [k, numeric])) as Record<Key, typeof numeric>)
type Values = z.infer<typeof schema>

const limits = new Map(FIELDS.flatMap((f) => f.items.map(([k, , o]) => [k, o] as const)))

export const PoForecastSettingsForm: React.FC = () => {
  const { success, failure } = useApiFeedback()
  const { data } = useGetPoForecastSettingsQuery()
  const [save, { isLoading }] = useSavePoForecastSettingsMutation()
  const { register, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (data) reset(Object.fromEntries(KEYS.map((k) => [k, String(data[k])])) as Values)
  }, [data, reset])

  const submit = handleSubmit(async (values) => {
    for (const k of KEYS) {
      const max = limits.get(k)?.max
      if (max !== undefined && Number(values[k]) > max) return setError(k, { message: `Cannot be above ${max}` })
    }
    try {
      await save(Object.fromEntries(KEYS.map((k) => [k, Number(values[k])])) as unknown as PoForecastSettings).unwrap()
      success('Forecast settings saved')
    } catch (error) {
      failure(error, 'Could not save the settings')
    }
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {FIELDS.map((group) => (
        <section key={group.title} className="rounded-lg border border-border bg-surface p-4">
          <h2 className="font-semibold text-text-primary">{group.title}</h2>
          <p className="mb-3 text-xs text-text-muted">{group.note}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {group.items.map(([key, label, opts]) => (
              <FormField key={key} label={label} htmlFor={`pfs-${key}`} error={errors[key]?.message}>
                <NumericInput id={`pfs-${key}`} decimal={!opts?.whole} className={fieldClass(errors[key]?.message)} {...register(key)} />
              </FormField>
            ))}
          </div>
        </section>
      ))}
      <div className="flex justify-end">
        <Button type="submit" isLoading={isLoading} disabled={!isDirty}>Save settings</Button>
      </div>
    </form>
  )
}
