'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { MentionText } from '@/components/mention-textarea/mentions'
import { zodResolver } from '@hookform/resolvers/zod'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { Modal } from '@/design-system/modals'
import { ReasonDialog } from '@/components/reason-dialog/ReasonDialog'
import { Container } from '@/components/layout'
import { FormActions } from '@/components/form-actions/FormActions'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { Switch } from '@/components/switch/Switch'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import {
  useAddPurchaseOrderDocumentsMutation,
  useCreateProcurementPurchaseOrderMutation,
  useGetProcurementPurchaseOrderQuery,
  useGetPurchaseOrderRemainingQuery,
  useSetPurchaseOrderOpenMutation,
  useUpdateProcurementPurchaseOrderMutation,
} from '@/services/api/procurement.api'
import { useAppSelector } from '@/store/hooks'
import { applyServerIssues } from '@/utils/apiErrors'
import { formatCalendarDay } from '@/utils/format'
import { isApprovedPo, PaymentBadge, PoStatusBadge } from '../shared/poMeta'
import { PoForecastPanel } from '../po-forecast/PoForecastPanel'
import { DownloadPoPdfButton } from '../shared/DownloadPoPdfButton'
import { ApprovalPanel, ApprovalRemarks, RejectionHistory, rejectionsOf } from './ApprovalPanel'
import { emptyPoValues, formPathOf, fromDetail, fromDuplicate, fromRemaining, poFormSchema, toPoBody, type PoFormValues } from './poForm'
import { PoOrderDetailsSection, PoSupplierSection } from './PoDetailsSections'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards/Card'
import { PoBatchesPanel } from './PoBatchesPanel'
import { PoProductsSection } from './PoProductsSection'
import { PoSamplesSection } from './PoSamplesSection'
import { PoAttachments } from './PoAttachments'
import { filesFormData } from '@/features/finance/payment-requests/schema'
import { PoTimeline } from './PoTimeline'
import { usePoActions } from './usePoActions'

const LIST = '/dashboard/procurement/purchase-orders'

const FORM_FIELDS = new Set(['supplierId', 'contactName', 'paymentTerms', 'destination', 'warehouseId', 'currency', 'etd', 'batches', 'samples'])

const REALTIME_VERB: Record<string, string> = {
  approved: 'approved',
  rejected: 'rejected',
  updated: 'updated',
  submitted: 'submitted',
  unlocked: 'unlocked',
  locked: 'locked',
  closed: 'closed',
  reopened: 'reopened',
}

interface PoFormScreenProps {
  purchaseOrderId?: number
}

export const PoFormScreen: React.FC<PoFormScreenProps> = ({ purchaseOrderId }) => {
  const router = useRouter()
  const params = useSearchParams()
  const remainingOf = Number(params.get('fromRemaining')) || undefined
  const duplicateOf = Number(params.get('duplicateOf')) || undefined
  const ability = useAppAbility()
  const canForecast = ability.can('read', 'procurement:po-forecast')
  const canWrite = ability.can('write', 'procurement:purchase-orders')
  const me = Number(useAppSelector((state) => state.auth.user?.id))
  const { success, failure, info } = useApiFeedback()

  const { data: po, isLoading, isError } = useGetProcurementPurchaseOrderQuery(purchaseOrderId ?? 0, { skip: purchaseOrderId === undefined })
  const { data: remaining, isLoading: loadingRemaining, error: remainingError } = useGetPurchaseOrderRemainingQuery(remainingOf ?? 0, { skip: remainingOf === undefined || purchaseOrderId !== undefined })

  const { data: original, isLoading: loadingOriginal, isError: originalError } = useGetProcurementPurchaseOrderQuery(duplicateOf ?? 0, { skip: duplicateOf === undefined || purchaseOrderId !== undefined })

  const form = useForm<PoFormValues>({ resolver: zodResolver(poFormSchema), defaultValues: emptyPoValues, mode: 'onTouched' })
  const { handleSubmit, reset, setError, formState } = form

  // Load the PO (or the remaining-units draft) into the form once per record
  const hydrated = useRef<string | null>(null)
  useEffect(() => {
    const key = po ? `po:${po.id}` : remaining ? `rem:${remaining.sourcePurchaseOrderId}` : original ? `dup:${original.id}` : null
    if (!key || hydrated.current === key) return
    hydrated.current = key
    reset(po ? fromDetail(po) : remaining ? fromRemaining(remaining) : fromDuplicate(original!))
  }, [po, remaining, original, reset])

  // Someone else acting on this PO: the page refetches on its own (SSE), this says who did what
  useRealtime('procurement.purchase-order', (message) => {
    const data = message.data as { id?: number; actorId?: number }
    if (!po || data.id !== po.id || data.actorId === me || !REALTIME_VERB[message.type]) return
    info(`${po.poNo} was just ${REALTIME_VERB[message.type]} by someone else.${message.type === 'approved' ? ' It is now locked.' : ''}`)
    if (message.type === 'updated') hydrated.current = null
  })

  const [createPo] = useCreateProcurementPurchaseOrderMutation()
  const [updatePo] = useUpdateProcurementPurchaseOrderMutation()
  const [addDocuments] = useAddPurchaseOrderDocumentsMutation()
  const [files, setFiles] = useState<File[]>([])
  const decisions = usePoActions()
  const [setOpen, { isLoading: toggling }] = useSetPurchaseOrderOpenMutation()
  const [saving, setSaving] = useState<'save' | 'submit' | null>(null)
  const [showForecast, setShowForecast] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [rejectingApproved, setRejectingApproved] = useState(false)

  const isNew = purchaseOrderId === undefined
  const editable = isNew ? canWrite : Boolean(po?.can.edit)
  const readOnly = !editable

  /** Uploads the files chosen on the form to a saved PO; a failure keeps them chosen so the user can retry. */
  const uploadFiles = async (id: number) => {
    if (files.length === 0) return
    try {
      await addDocuments({ id, body: filesFormData(files) }).unwrap()
      setFiles([])
    } catch (error) {
      failure(error, 'The purchase order was saved, but the attachments could not be uploaded. Try again')
    }
  }

  /** Saves the form; `submit` also sends a draft for approval. A saved draft without changes is just submitted. */
  const save = (submitForApproval: boolean) =>
    handleSubmit(async (values) => {
      if (po && submitForApproval && !formState.isDirty) {
        await uploadFiles(po.id)
        await decisions.submit(po)
        return
      }
      setSaving(submitForApproval ? 'submit' : 'save')
      try {
        const body = toPoBody(values, { sourcePurchaseOrderId: po?.source?.id ?? remaining?.sourcePurchaseOrderId, expectedUpdatedAt: po?.updatedAt, submit: submitForApproval })
        const saved = po ? await updatePo({ id: po.id, body }).unwrap() : await createPo(body).unwrap()
        await uploadFiles(saved.id)
        const what = submitForApproval ? 'sent for approval' : po?.unlockedAt ? 'saved and locked again' : po ? 'saved' : 'saved as a draft'
        success(`${saved.poNo} ${what}`)
        if (po) {
          hydrated.current = null
        } else {
          router.replace(`${LIST}/${saved.id}`)
        }
      } catch (error) {
        const placed = applyServerIssues(error, (field, issue, options) => setError(formPathOf(values, field) as never, issue, options), (field) => FORM_FIELDS.has(field.split('.')[0]))
        if (!placed) failure(error, 'Could not save the purchase order')
      } finally {
        setSaving(null)
      }
    })()

  const deletePo = async () => {
    if (po && (await decisions.remove(po))) router.push(LIST)
  }

  const changeOpen = async (isOpen: boolean) => {
    if (!po) return
    try {
      await setOpen({ id: po.id, isOpen }).unwrap()
      success(`${po.poNo} ${isOpen ? 'reopened' : 'closed'}`)
      setConfirmClose(false)
    } catch (error) {
      failure(error, `Could not ${isOpen ? 'reopen' : 'close'} the PO`)
    }
  }

  if ((purchaseOrderId && isLoading) || (isNew && remainingOf && loadingRemaining) || (isNew && duplicateOf && loadingOriginal)) {
    return (
      <Container size="full" className="flex justify-center py-16">
        <Spinner />
      </Container>
    )
  }

  if ((purchaseOrderId && (isError || !po)) || (isNew && remainingOf && remainingError) || (isNew && duplicateOf && originalError)) {
    return (
      <Container size="full" className="py-16 text-center">
        <p className="font-medium text-text-primary">{isNew ? duplicateOf ? 'The purchase order to duplicate could not be found.' : 'There are no remaining units to move from that PO.' : 'This purchase order could not be found.'}</p>
        <Link href={LIST} className="mt-2 inline-block text-sm text-primary-600 hover:underline">
          Back to purchase orders
        </Link>
      </Container>
    )
  }

  const title = po?.poNo ?? (remaining ? `New PO from ${remaining.sourcePoNo}` : original ? `Duplicate of ${original.poNo}` : 'New purchase order')
  const fromSource = po?.source ?? (remaining ? { id: remaining.sourcePurchaseOrderId, poNo: remaining.sourcePoNo } : null)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4">
        <Button type="button" variant="outline" onClick={() => router.push(LIST)} disabled={Boolean(saving)}>
          Back to purchase orders
        </Button>
      </div>
      <form onSubmit={(event) => (event.preventDefault(), void save(false))} noValidate className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-text-primary sm:text-2xl">{title}</h1>
              {po && <PoStatusBadge status={po.status} />}
              {po && <PaymentBadge payment={po.payment} withPercent />}
            </div>
            {po?.externalRef && <p className="text-xs text-text-muted">Sheet PO number: {po.externalRef}</p>}
            {fromSource && (
              <p className="text-xs text-text-muted">
                Takes over units left on{' '}
                <Link href={`${LIST}/${fromSource.id}`} className="text-primary-600 hover:underline">
                  {fromSource.poNo}
                </Link>
              </p>
            )}
          </div>
          {po && (
            // The other actions (packaging lists, purchase invoices, payment requests) are in the list's Actions menu
            <div className="flex items-center gap-4">
              <DownloadPoPdfButton purchaseOrderId={po.id} />
              {canForecast && (
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForecast(true)}>PO Forecast</Button>
              )}
              <label className="flex items-center gap-2 text-sm font-medium text-text-primary">
                <Switch
                  checked={po.isOpen}
                  disabled={!po.can.toggleOpen || toggling}
                  onCheckedChange={(next) => (next ? void changeOpen(true) : setConfirmClose(true))}
                  aria-label="PO open"
                />
                PO open
              </label>
            </div>
          )}
        </div>

        {po && po.status === 'PENDING_APPROVAL' && (
          <ApprovalPanel
            po={po}
            busy={decisions.busy?.action === 'approve' || decisions.busy?.action === 'reject' ? decisions.busy.action : null}
            onApprove={(remarks, mentions) => void decisions.approve(po, remarks, mentions)}
            onReject={(reason, mentions) => void decisions.reject(po, reason, mentions)}
          />
        )}
        {po && isApprovedPo(po) && <ApprovalRemarks approval={po.approval} />}
        {po && po.status === 'DRAFT' && po.rejectionReason && (
          rejectionsOf(po.events).length > 0 ? (
            <>
              <RejectionHistory rejections={rejectionsOf(po.events)} />
              <p role="status" className="text-sm text-danger-700">It is back in draft: update it and submit it for approval again.</p>
            </>
          ) : (
            <p role="status" className="rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
              <strong>Rejected by {po.decidedBy?.name ?? 'an approver'}:</strong> “<MentionText text={po.rejectionReason} />”. It is back in draft: update it and submit it for approval again.
            </p>
          )
        )}

        <PoSupplierSection form={form} readOnly={readOnly} supplierLocked={Boolean(fromSource)} />
        <PoOrderDetailsSection form={form} readOnly={readOnly} platformLocked={Boolean(po && po.status !== 'DRAFT')} />
        {po && isApprovedPo(po) && (
          <Card>
            <CardHeader>
              <CardTitle>Batches</CardTitle>
            </CardHeader>
            <CardContent>
              <PoBatchesPanel purchaseOrderId={po.id} withAdd />
            </CardContent>
          </Card>
        )}
        <PoProductsSection form={form} readOnly={readOnly} fixedProducts={Boolean(fromSource)} purchaseOrderId={po?.id} />
        <PoSamplesSection form={form} readOnly={readOnly} purchaseOrderId={po?.id} />
        <PoAttachments po={po} files={files} onFilesChange={setFiles} readOnly={readOnly} disabled={Boolean(saving)} />

        {po && isApprovedPo(po) && po.unlockedAt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-500 bg-warning-50 px-4 py-3 text-sm text-warning-700">
            <p>
              <strong>Unlocked for editing</strong> by {po.unlockedBy?.name ?? 'an approver'} on {formatCalendarDay(po.unlockedAt)}. Saving your changes locks it again; it stays approved.
            </p>
            {po.can.lock && (
              <Button type="button" size="sm" variant="outline" isLoading={decisions.busy?.action === 'lock'} onClick={() => void decisions.lock(po)}>
                Lock without changes
              </Button>
            )}
          </div>
        )}

        {po && isApprovedPo(po) && !po.unlockedAt && (
          <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary-50 px-4 py-3 text-sm">
            <svg className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <div>
              <p className="font-semibold text-text-primary">Locked once approved</p>
              <p className="text-text-muted">
                Every field is read-only until an approver unlocks it. For leftover units, close this PO and use “Create PO from remaining”.
                {po.can.createFromRemaining && (
                  <>
                    {' '}
                    <Link href={`${LIST}/new?fromRemaining=${po.id}`} className="font-medium text-primary-600 hover:underline">
                      Create PO from remaining ({po.remainingForNewPo.toLocaleString('en-CA')} units)
                    </Link>
                  </>
                )}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 gap-2">
              {po.can.markReadyToShip && (
                <Button type="button" size="sm" isLoading={decisions.busy?.action === 'readyToShip'} onClick={() => void decisions.readyToShip(po)}>
                  Ready To Ship
                </Button>
              )}
              {po.can.rejectApproved && (
                <Button type="button" size="sm" variant="outline" className="text-danger-600" isLoading={decisions.busy?.action === 'rejectApproved'} onClick={() => setRejectingApproved(true)}>
                  Reject PO
                </Button>
              )}
              {po.can.unlock && (
                <Button type="button" size="sm" variant="outline" isLoading={decisions.busy?.action === 'unlock'} onClick={() => void decisions.unlock(po)}>
                  Unlock for editing
                </Button>
              )}
            </div>
          </div>
        )}

        {po && <PoTimeline events={po.events} />}

        <FormActions>
          {po?.can.delete && (
            <Button type="button" variant="danger" className="sm:mr-auto" onClick={() => setConfirmDelete(true)} disabled={Boolean(saving)}>
              Delete PO
            </Button>
          )}
          {!readOnly && (
            <Button type="button" variant="outline" onClick={() => router.push(LIST)} disabled={Boolean(saving)}>
              Cancel
            </Button>
          )}
          {editable && (isNew || po?.status === 'DRAFT') && (
            <>
              <Button type="button" variant="outline" isLoading={saving === 'save'} disabled={Boolean(saving) || (!isNew && !formState.isDirty && files.length === 0)} onClick={() => void save(false)}>
                Save draft
              </Button>
              <Button type="button" isLoading={saving === 'submit' || decisions.busy?.action === 'submit'} disabled={Boolean(saving)} onClick={() => void save(true)}>
                {po?.rejectionReason ? 'Resubmit for approval' : 'Submit for approval'}
              </Button>
            </>
          )}
          {editable && !isNew && po?.status !== 'DRAFT' && (
            <Button type="submit" isLoading={saving === 'save'} disabled={Boolean(saving) || (!formState.isDirty && files.length === 0)}>
              {po?.unlockedAt ? 'Save & lock' : 'Save'}
            </Button>
          )}
        </FormActions>
      </form>

      {po && canForecast && (
        <Modal isOpen={showForecast} onClose={() => setShowForecast(false)} title={`PO Forecast · ${po.poNo}`} size="2xl" closeOnEscape closeOnBackdropClick>
          {showForecast && <PoForecastPanel poId={po.id} />}
        </Modal>
      )}

      <ConfirmDialog
        isOpen={confirmDelete}
        title={`Delete ${po?.poNo ?? 'PO'}`}
        confirmLabel="Delete PO"
        tone="danger"
        busy={decisions.busy?.action === 'delete'}
        onConfirm={() => void deletePo()}
        onClose={() => setConfirmDelete(false)}
      >
        <p>This PO is deleted for good, with its lines and timeline. A PO with a packaging list attached cannot be deleted.</p>
      </ConfirmDialog>

      {po && (
        <ReasonDialog
          isOpen={rejectingApproved}
          title={`Reject ${po.poNo}?`}
          description="It is already approved. Rejecting sends it back to draft and it must be submitted and approved again. This is refused once its container has been delivered to the warehouse."
          confirmLabel="Reject PO"
          mentionScope="purchase-order"
          placeholder="e.g. Supplier cancelled the order"
          minLength={3}
          submitting={decisions.busy?.action === 'rejectApproved'}
          onConfirm={async (reason, mentions) => {
            const done = await decisions.rejectApproved(po, reason, mentions)
            if (done) setRejectingApproved(false)
            return done
          }}
          onClose={() => setRejectingApproved(false)}
        />
      )}

      <ConfirmDialog isOpen={confirmClose} title={`Close ${po?.poNo ?? 'PO'}`} confirmLabel="Close PO" tone="danger" busy={toggling} onConfirm={() => void changeOpen(false)} onClose={() => setConfirmClose(false)}>
        <p>A closed PO takes no new packaging lists or payments and stops ERD reminders. Units not packed yet can move to a new PO with “Create PO from remaining”.</p>
      </ConfirmDialog>
    </Container>
  )
}
