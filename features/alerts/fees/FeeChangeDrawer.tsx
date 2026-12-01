'use client'

import React, { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format, parseISO } from 'date-fns'
import { z } from 'zod'
import { ChoiceSelect } from '@/components/choice-select/ChoiceSelect'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Button } from '@/design-system/buttons'
import { LineChart } from '@/design-system/charts'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { fieldClass, FormField } from '@/components/form-field/FormField'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { DrawerDetail as Detail, DrawerDetails, DrawerSection as Section, SideDrawer } from '@/features/shipping/shared/SideDrawer'
import { useGetFeeChangeQuery, useUpdateFeeChangeMutation } from '@/services/api/feeAlerts.api'
import { FEE_STATUSES, FEE_TYPE_META, feeAmount, percent, STATUS_CHOICES, STATUS_META } from './feeMeta'
import type { FeeChangeDetail, FeeFacts } from './types'

const schema = z.object({ status: z.enum(FEE_STATUSES as [string, ...string[]]), note: z.string().trim().max(1000, 'The note is too long') })
type Values = z.infer<typeof schema>

const dims = (facts: FeeFacts | null) => (facts?.dims ? `${facts.dims.map((side) => side.toFixed(1)).join(' × ')} ${facts.dimUnit ?? ''}`.trim() : '—')
const weight = (facts: FeeFacts | null) => (facts?.weight != null ? `${facts.weight} ${facts.weightUnit ?? ''}`.trim() : '—')

/** `old → new`, the new one in red when it differs. */
const Moved: React.FC<{ before: string; after: string }> = ({ before, after }) => (
  <span className="tabular-nums">
    {before} → <span className={before === after ? undefined : 'font-semibold text-danger-700'}>{after}</span>
  </span>
)

const Form: React.FC<{ change: FeeChangeDetail; onSaved: () => void }> = ({ change, onSaved }) => {
  const { success, failure } = useApiFeedback()
  const [update, { isLoading }] = useUpdateFeeChangeMutation()
  const { control, register, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { status: change.status, note: change.note ?? '' } })
  useEffect(() => reset({ status: change.status, note: change.note ?? '' }), [change.id, change.status, change.note, reset])

  const submit = handleSubmit((values) =>
    update({ id: change.id, status: values.status as Values['status'] & typeof change.status, note: values.note })
      .unwrap()
      .then(() => {
        success('Saved.')
        onSaved()
      })
      .catch((error) => failure(error, 'Could not save'))
  )

  return (
    <form onSubmit={submit} className="space-y-3">
      <FormField label="Status" htmlFor="fee-drawer-status">
        <Controller control={control} name="status" render={({ field }) => <ChoiceSelect id="fee-drawer-status" title="Status" value={field.value as typeof change.status} options={STATUS_CHOICES} onChange={field.onChange} />} />
      </FormField>
      <FormField label="Note" htmlFor="fee-drawer-note" error={formState.errors.note?.message}>
        <textarea id="fee-drawer-note" rows={3} maxLength={1000} placeholder="Add a note…" className={fieldClass(formState.errors.note?.message)} {...register('note')} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" size="sm" variant="primary" disabled={!formState.isDirty || isLoading}>
          Save
        </Button>
      </div>
    </form>
  )
}

interface Props {
  /** The fee change shown; null keeps the drawer closed. */
  id: number | null
  canManageStatus: boolean
  onClose: () => void
}

/** One fee increase: the fee stack before and after, what changed on the listing, the fee's history and (for PM managers) its status and note. */
export const FeeChangeDrawer: React.FC<Props> = ({ id, canManageStatus, onClose }) => {
  const { data: change, isFetching, isError } = useGetFeeChangeQuery(id ?? 0, { skip: id === null })
  const meta = change && FEE_TYPE_META[change.feeType]
  const trend = (change?.trend ?? []).map((point) => ({ label: format(parseISO(point.date), 'MMM d'), fee: point.amount }))

  return (
    <SideDrawer
      open={id !== null}
      title={change?.sku ?? 'Fee change'}
      subtitle={change && `${change.asin}${change.productName ? ` · ${change.productName}` : ''}`}
      onClose={onClose}
      state={!change && isFetching ? 'loading' : isError || !change ? 'error' : 'ready'}
      errorMessage="Could not load this fee change."
    >
      {change && meta && (
        <>
          <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
            <MarketplaceFlag marketplace={change.countryCode} />
            <StatusBadge label={meta.label} tone={meta.tone} />
            <span className="text-sm text-text-muted">{change.reason}</span>
            <span className="ml-auto text-sm font-semibold tabular-nums text-danger-700">
              +{feeAmount(change.increase, change.currency)}
              {percent(change.increasePct)}
            </span>
          </div>

          <Section title={`Fee breakdown · per unit${change.priceAtChange ? ` at ${feeAmount(change.priceAtChange, change.currency)}` : ''}`}>
            <DrawerDetails>
              {change.stack.map((item) => (
                <Detail key={item.feeType} label={FEE_TYPE_META[item.feeType].label}>
                  {item.current === null ? (
                    <span className="text-text-muted">—</span>
                  ) : item.previous === null || !item.changedInThisRow ? (
                    <span className="tabular-nums">{feeAmount(item.current, change.currency)}</span>
                  ) : (
                    <Moved before={feeAmount(item.previous, change.currency)} after={feeAmount(item.current, change.currency)} />
                  )}
                </Detail>
              ))}
            </DrawerDetails>
          </Section>

          {change.feeType === 'FBA_FULFILLMENT' && change.after && (
            <Section title="Dimensions and size tier">
              <DrawerDetails>
                <Detail label="Size">
                  <Moved before={dims(change.before)} after={dims(change.after)} />
                </Detail>
                <Detail label="Weight">
                  <Moved before={weight(change.before)} after={weight(change.after)} />
                </Detail>
                <Detail label="Size tier">
                  <Moved before={change.before?.tier ?? '—'} after={change.after.tier ?? '—'} />
                </Detail>
              </DrawerDetails>
            </Section>
          )}

          <Section title={`${meta.label} fee history · last 6 months`}>
            <LineChart data={trend} xKey="label" yKeys={[{ key: 'fee', name: meta.label, color: '#111827' }]} height={180} />
            <p className="mt-2 text-xs text-text-muted">Seen first on {format(parseISO(change.effectiveDate), 'MMM d, yyyy')}.</p>
          </Section>

          <Section title="Status">
            {canManageStatus ? (
              <Form change={change} onSaved={() => undefined} />
            ) : (
              <DrawerDetails>
                <Detail label="Status">
                  <StatusBadge label={STATUS_META[change.status].label} tone={STATUS_META[change.status].tone} />
                </Detail>
                {change.note && <Detail label="Note">{change.note}</Detail>}
              </DrawerDetails>
            )}
          </Section>
        </>
      )}
    </SideDrawer>
  )
}
