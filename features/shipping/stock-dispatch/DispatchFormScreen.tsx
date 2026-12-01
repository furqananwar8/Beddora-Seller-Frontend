'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { scrollToFirstFieldError } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useCreateStockDispatchMutation, useGetStockDispatchQuery, useUpdateStockDispatchMutation } from '@/services/api/stockDispatch.api'
import { applyServerIssues } from '@/utils/apiErrors'
import { DispatchDetailsSection } from './DispatchDetailsSection'
import { DispatchLinesSection } from './DispatchLinesSection'
import { DISPATCH_BASE, DISPATCH_STATUS_META, isDispatchEditable } from './dispatchMeta'
import { DISPATCH_FIELDS, dispatchSchema, emptyDispatchValues, fromDetail, toBody, type DispatchFormValues } from './dispatchSchema'
import { StatusBadge } from '@/components/status-badge/StatusBadge'

export const DispatchFormScreen: React.FC<{ dispatchId?: number }> = ({ dispatchId }) => {
  const router = useRouter()
  const canWrite = useAppAbility().can('write', 'shipping:stock-dispatch')
  const { success, failure } = useApiFeedback()
  const isNew = dispatchId === undefined

  const { data: dispatch, isLoading, isError } = useGetStockDispatchQuery(dispatchId ?? 0, { skip: isNew })
  const [createDispatch] = useCreateStockDispatchMutation()
  const [updateDispatch] = useUpdateStockDispatchMutation()
  const [saving, setSaving] = useState(false)

  const form = useForm<DispatchFormValues>({ resolver: zodResolver(dispatchSchema), defaultValues: emptyDispatchValues(), mode: 'onTouched' })
  const { handleSubmit, reset, setError } = form

  // Load the saved dispatch into the form once per record
  const hydrated = useRef<number | null>(null)
  useEffect(() => {
    if (!dispatch || hydrated.current === dispatch.id) return
    hydrated.current = dispatch.id
    reset(fromDetail(dispatch))
  }, [dispatch, reset])

  // A shipped dispatch is only viewed
  const readOnly = !canWrite || (dispatch ? !isDispatchEditable(dispatch.status) : false)

  const submit = handleSubmit(async (values) => {
    setSaving(true)
    try {
      if (dispatch) {
        await updateDispatch({ id: dispatch.id, body: toBody(values, true) }).unwrap()
        success(`${dispatch.ref} saved`)
      } else {
        const created = await createDispatch(toBody(values, false)).unwrap()
        success(`${created.ref} created`)
      }
      router.push(DISPATCH_BASE)
    } catch (error) {
      // Field-level problems (a product that is no longer orderable, an address outside its province) show under their inputs
      if (!applyServerIssues(error, setError, DISPATCH_FIELDS)) failure(error, 'Could not save the dispatch')
    } finally {
      setSaving(false)
    }
  }, scrollToFirstFieldError)

  if (!isNew && isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    )
  }
  if (!isNew && (isError || !dispatch)) return <div className="py-24 text-center font-medium text-danger-600">Could not load this dispatch.</div>

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">{isNew ? 'Create dispatch order' : readOnly ? 'Dispatch order' : 'Edit dispatch order'}</h1>
          <span className="rounded-full bg-secondary-100 px-2.5 py-0.5 font-mono text-xs text-text-secondary">{dispatch ? dispatch.ref : 'New'}</span>
          {dispatch && <StatusBadge label={DISPATCH_STATUS_META[dispatch.status].label} tone={DISPATCH_STATUS_META[dispatch.status].tone} />}
        </div>
        <Button type="button" variant="outline" onClick={() => router.push(DISPATCH_BASE)}>
          All dispatches
        </Button>
      </div>

      {dispatch && !isDispatchEditable(dispatch.status) && <p className="mb-4 rounded-lg bg-secondary-100 px-3 py-2 text-sm text-text-secondary">This dispatch is shipped, so it can no longer be changed.</p>}

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <DispatchDetailsSection form={form} readOnly={readOnly} current={dispatch && { status: dispatch.status, customerName: dispatch.customer.name }} />
        <DispatchLinesSection form={form} readOnly={readOnly} />
        {!readOnly && (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => router.push(DISPATCH_BASE)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              {isNew ? 'Create dispatch' : 'Save'}
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}
