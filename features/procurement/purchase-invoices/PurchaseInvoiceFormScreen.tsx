'use client'

import { MentionField } from '@/components/mention-textarea/MentionField'
import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Container } from '@/components/layout'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { SingleDatePicker } from '@/components/single-date-picker/SingleDatePicker'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Button } from '@/design-system/buttons'
import { Input, Select } from '@/design-system/inputs'
import { Spinner } from '@/design-system/loaders'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { DocumentChips } from '@/features/finance/shared/DocumentChips'
import { FormField } from '@/features/finance/shared/FormField'
import { scrollToFirstFieldError } from '@/components/form-field/FormField'
import { FormSection as Section } from '@/features/finance/shared/FormSection'
import { SelectShell } from '@/features/finance/shared/SelectShell'
import { toDateInputValue } from '@/features/finance/shared/format'
import { PartnerChips, PartnerSelect, toPartnerOption } from '@/features/finance/payment-requests/PartnerSelect'
import { CURRENCIES, currencyOptions } from '@/features/finance/shared/currency'
import { filesFormData } from '@/features/finance/payment-requests/schema'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { FinanceDocument, PartnerOption, useGetPartnerQuery } from '@/services/api/finance.api'
import { GstTypeField } from '@/features/finance/shared/GstFields'
import { useDebounce } from '@/utils/debounce'
import type { CostCenterSource } from '@/features/finance/shared/CostCenterSelect'
import { withQueryParam } from '@/features/finance/payment-requests/requestDraftStore'
import { invoiceDraft } from './invoiceDraftStore'
import {
  PurchaseInvoiceDetail,
  purchaseInvoiceDocumentPath,
  useAddPurchaseInvoiceDocumentsMutation,
  useCreatePurchaseInvoiceMutation,
  useGetProcurementPurchaseOrderQuery,
  useGetProcurementPurchaseOrdersQuery,
  type InvoiceableBatch,
  type PoStatus,
  type PurchaseOrderListItem,
  useGetPurchaseInvoiceQuery,
  useGetPurchaseOrderInvoiceDocumentsQuery,
  useGetPurchaseInvoiceBatchesQuery,
  useGetPurchaseInvoiceDestinationsQuery,
  useGetPurchaseInvoiceCostCentersQuery,
  usePurchaseInvoiceActionMutation,
  useRemovePurchaseInvoiceDocumentMutation,
  useUpdatePurchaseInvoiceMutation,
} from '@/services/api/procurement.api'
import { financeDocumentPath } from '@/features/finance/shared/downloadDocument'
import { DESTINATION_LABEL, PO_STATUS_META, PURCHASE_INVOICES_URL, PURCHASE_INVOICE_STATUS_META, formatPoNo, isApprovedPo } from '../shared/poMeta'
import { InvoiceExpensesSection, InvoiceTotalsSection } from './InvoiceExpensesSection'
import { InvoiceCategoriesSection } from './InvoiceCategoriesSection'
import { InvoiceItemsSection } from './InvoiceItemsSection'
import { useInvoiceGst } from './useInvoiceGst'
import { PoPackagingListsPanel } from '../shared/PoPackagingListsSection'
import { PoPaymentsPanel } from './PoPaymentsPanel'
import {
  PurchaseInvoiceFormValues,
  batchSummary,
  categoriesFromInvoice,
  emptyFormValues,
  expensesFromInvoice,
  invoiceTotals,
  linesFromInvoice,
  linesFromBatches,
  linesFromPurchaseOrder,
  purchaseInvoiceSchema,
  toCreateFormData,
  toUpdateBody,
} from './schema'

/** Only an approved purchase order can be invoiced. */
const APPROVED_STATUSES = (Object.keys(PO_STATUS_META) as PoStatus[]).filter((status) => isApprovedPo({ status }))

const positiveParam = (value: string | null): number | null => {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

const toFormValues = (detail: PurchaseInvoiceDetail): PurchaseInvoiceFormValues => ({
  partnerId: String(detail.partner.id),
  invoiceNo: detail.invoiceNo,
  invoiceDate: toDateInputValue(detail.invoiceDate),
  marketplaceId: detail.marketplaceId ? String(detail.marketplaceId) : '',
  currency: detail.currency,
  gstType: detail.gstType,
  lines: linesFromInvoice(detail),
  categories: categoriesFromInvoice(detail),
  expenses: expensesFromInvoice(detail),
  refunds: expensesFromInvoice(detail, true),
  remarks: detail.remarks ?? '',
})

/**
 * Raise a purchase invoice from a purchase order (`?purchaseOrderId=`), or edit a draft / rejected one (`?edit=`).
 * A new invoice starts from the PO: its supplier, destination and currency (which stay locked to it), its items,
 * and the documents of its payment requests. Each item and additional expense is booked to its own expense.
 * Every save renders the invoice PDF in the background; its creator is notified once it is ready.
 */
export const PurchaseInvoiceFormScreen: React.FC = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = positiveParam(searchParams.get('edit'))
  const { success, failure, error: errorToast } = useApiFeedback()
  const onInvalid = () => {
    errorToast('Fill in all required fields')
    scrollToFirstFieldError()
  }

  const [savedId, setSavedId] = useState<number | null>(null)
  const invoiceId = editId ?? savedId
  const { data: detail, isLoading: loadingDetail, isError: detailError } = useGetPurchaseInvoiceQuery(invoiceId ?? 0, { skip: invoiceId === null })
  // /new?purchaseOrderId= starts from that PO (locked); plain /new may still pick one on the form (optional)
  const urlPurchaseOrderId = positiveParam(searchParams.get('purchaseOrderId'))
  const [pickedPo, setPickedPo] = useState<PurchaseOrderListItem | null>(null)
  const [poSearch, setPoSearch] = useState('')
  const purchaseOrderId = detail ? (detail.purchaseOrder?.id ?? null) : (urlPurchaseOrderId ?? pickedPo?.id ?? null)
  const isNew = editId === null
  // A PI is raised from a purchase order; without one the invoice is a BILL against a partner
  const isBill = detail ? detail.kind === 'BILL' : purchaseOrderId === null

  // Also read when editing: its payments are shown beside the invoice
  const { data: po, isError: poError } = useGetProcurementPurchaseOrderQuery(purchaseOrderId ?? 0, { skip: purchaseOrderId === null })
  // A new PI is raised from batches with a final packaging list: all of them to start with, narrowed on the form
  const { data: invoiceable } = useGetPurchaseInvoiceBatchesQuery(purchaseOrderId ?? 0, { skip: editId !== null || purchaseOrderId === null })
  const [skippedBatches, setSkippedBatches] = useState<number[]>([])
  const batches = (invoiceable ?? []).filter((batch) => !skippedBatches.includes(batch.id))
  const { data: poDocuments } = useGetPurchaseOrderInvoiceDocumentsQuery(purchaseOrderId ?? 0, { skip: !isNew || purchaseOrderId === null })
  const { data: supplierProfile, isError: supplierError } = useGetPartnerQuery(po?.supplier.id ?? 0, { skip: !po })
  // Without access to partner profiles the PO's own supplier record still names the partner
  const supplier = supplierProfile ?? (po && supplierError ? { ...po.supplier, type: 'SUPPLIER' as const } : undefined)
  const { data: costCenters, isFetching: loadingCostCenters } = useGetPurchaseInvoiceCostCentersQuery()
  const { data: marketplaces } = useGetPurchaseInvoiceDestinationsQuery()

  const debouncedPoSearch = useDebounce(poSearch.trim(), 300)
  const { data: poOptions, isFetching: loadingPos } = useGetProcurementPurchaseOrdersQuery({ page: 1, limit: 20, search: debouncedPoSearch, statuses: APPROVED_STATUSES }, { skip: !isNew || urlPurchaseOrderId !== null || Boolean(savedId) })

  const [createInvoice] = useCreatePurchaseInvoiceMutation()
  const [updateInvoice] = useUpdatePurchaseInvoiceMutation()
  const [addDocuments] = useAddPurchaseInvoiceDocumentsMutation()
  const [removeDocument] = useRemovePurchaseInvoiceDocumentMutation()
  const [runAction] = usePurchaseInvoiceActionMutation()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<PurchaseInvoiceFormValues>({ resolver: zodResolver(purchaseInvoiceSchema), defaultValues: emptyFormValues })

  const [partner, setPartner] = useState<PartnerOption | null>(null)
  const [carried, setCarried] = useState<FinanceDocument[] | null>(null)
  const [files, setFiles] = useState<File[]>([])
  const [saving, setSaving] = useState<'draft' | 'submit' | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const hydrated = useRef(false)
  // Back from creating a cost center: what was typed before leaving, applied in place of the saved/PO values
  const [draft] = useState(() => (searchParams.get('restore') === '1' ? invoiceDraft.peek() : null))
  const applyDraft = () => {
    if (!draft) return false
    reset(draft.values)
    setPartner(draft.partner)
    setFiles(draft.files)
    if (draft.carried) setCarried(draft.carried)
    invoiceDraft.clear()
    return true
  }

  // Editing: load the saved invoice into the form once.
  useEffect(() => {
    if (isNew || !detail || hydrated.current) return
    hydrated.current = true
    if (applyDraft()) return
    reset(toFormValues(detail))
    setPartner(toPartnerOption(detail.partner))
  }, [isNew, detail, reset])

  // New bill: nothing to start from but the partner, picked on the form
  useEffect(() => {
    if (!isNew || !isBill || hydrated.current) return
    hydrated.current = true
    if (!applyDraft()) reset({ ...emptyFormValues, currency: CURRENCIES[0] })
  }, [isNew, isBill, reset])

  // New PI: start from the purchase order once its supplier is known
  useEffect(() => {
    if (!isNew || !po || !supplier || !invoiceable || hydrated.current) return
    hydrated.current = true
    if (applyDraft()) return
    reset({ ...emptyFormValues, partnerId: String(supplier.id), currency: po.currency, lines: linesFromBatches(po, batches) })
    setPartner(toPartnerOption(supplier))
  }, [isNew, po, supplier, invoiceable, reset])

  // Plain /new, a PO picked: its supplier, currency and the batches' items replace the bill's, keeping SKUs added by hand
  const appliedPo = useRef<number | null>(null)
  useEffect(() => {
    if (!pickedPo || !po || !supplier || !invoiceable || appliedPo.current === pickedPo.id) return
    appliedPo.current = pickedPo.id
    setSkippedBatches([])
    setPartner(toPartnerOption(supplier))
    setValue('partnerId', String(supplier.id), { shouldValidate: true })
    setValue('currency', po.currency, { shouldDirty: true })
    const batchSkus = new Set(invoiceable.flatMap((batch) => batch.lines.map((line) => line.productId)))
    const current = getValues('lines')
    const fromBatches = linesFromBatches(po, invoiceable).map((line) => current.find((row) => row.productId === line.productId) ?? line)
    setValue('lines', [...fromBatches, ...current.filter((row) => !batchSkus.has(row.productId))], { shouldDirty: true })
  }, [pickedPo, po, supplier, invoiceable, getValues, setValue])

  const pickPurchaseOrder = (next: PurchaseOrderListItem | null) => {
    appliedPo.current = null
    setPickedPo(next)
  }

  // The destination is the PO's, as soon as the destination options have loaded; it cannot be changed here
  useEffect(() => {
    if (!po || !marketplaces || !hydrated.current) return
    const destination = marketplaces.find((marketplace) => marketplace.code === po.destination)
    if (destination && getValues('marketplaceId') !== String(destination.id)) setValue('marketplaceId', String(destination.id), { shouldDirty: true })
    // `partner` is set by the hydration above, so this re-runs once the form holds the PO
  }, [po, marketplaces, getValues, setValue, partner])

  // Back from creating a cost center: book the first item (then expense) still without one to the L4 just created
  const costCenterParam = positiveParam(searchParams.get('costCenterId'))
  const appliedCostCenter = useRef(false)
  useEffect(() => {
    if (!hydrated.current || appliedCostCenter.current || costCenterParam === null) return
    appliedCostCenter.current = true
    const value = String(costCenterParam)
    const options = { shouldValidate: true, shouldDirty: true }
    const line = getValues('lines').findIndex((row) => !row.costCenterId)
    const expense = getValues('expenses').findIndex((row) => !row.costCenterId)
    const refund = getValues('refunds').findIndex((row) => !row.costCenterId)
    if (line !== -1) setValue(`lines.${line}.costCenterId`, value, options)
    else if (expense !== -1) setValue(`expenses.${expense}.costCenterId`, value, options)
    else if (refund !== -1) setValue(`refunds.${refund}.costCenterId`, value, options)
    // `partner` is set by the hydration above, so this runs right after it
  }, [costCenterParam, partner, getValues, setValue])

  // New: every document of the PO's payment requests is carried over until removed.
  useEffect(() => {
    if (isNew && poDocuments && carried === null) setCarried(poDocuments)
  }, [isNew, poDocuments, carried])

  const currency = watch('currency')
  const lines = useWatch({ control, name: 'lines' }) ?? []
  const expenses = useWatch({ control, name: 'expenses' }) ?? []
  const refunds = useWatch({ control, name: 'refunds' }) ?? []
  const categories = useWatch({ control, name: 'categories' }) ?? []
  const gst = useInvoiceGst(control, setValue)
  const totals = invoiceTotals({ lines, expenses, refunds, categories, gstType: gst.type }, gst.rates)
  const savedDocuments: FinanceDocument[] = detail?.documents ?? []
  const shownDocuments = isNew && !savedId ? (carried ?? []) : savedDocuments

  /** Before the first save a carried document is just dropped; afterwards the server unlinks (carried) or deletes (uploaded) it. */
  const removeShown = async (doc: FinanceDocument) => {
    if (!invoiceId) return setCarried((current) => (current ?? []).filter((item) => item.id !== doc.id))
    setRemovingId(doc.id)
    try {
      await removeDocument({ id: invoiceId, documentId: doc.id }).unwrap()
    } catch (error) {
      failure(error, 'Could not remove the document')
    } finally {
      setRemovingId(null)
    }
  }

  /** A bill's partner is picked here (a PI's is its PO's supplier); its currency is the starting point. */
  const pickPartner = (option: PartnerOption) => {
    setPartner(option)
    setValue('partnerId', String(option.id), { shouldValidate: true })
    if (CURRENCIES.includes(option.currency as (typeof CURRENCIES)[number])) setValue('currency', option.currency, { shouldDirty: true })
  }

  /** Picking batches re-reads the items from them, keeping what was typed for SKUs that stay and the SKUs added by hand. */
  const pickBatches = (picked: InvoiceableBatch[]) => {
    if (!po) return
    setSkippedBatches((invoiceable ?? []).filter((batch) => !picked.some((item) => item.id === batch.id)).map((batch) => batch.id))
    const batchSkus = new Set((invoiceable ?? []).flatMap((batch) => batch.lines.map((line) => line.productId)))
    const current = getValues('lines')
    const fromBatches = linesFromBatches(po, picked).map((line) => current.find((row) => row.productId === line.productId) ?? line)
    setValue('lines', [...fromBatches, ...current.filter((row) => !batchSkus.has(row.productId))], { shouldDirty: true })
  }

  const documentPath = (doc: FinanceDocument) => (invoiceId ? purchaseInvoiceDocumentPath(invoiceId, doc.id) : financeDocumentPath(doc.id))

  const persist = async (values: PurchaseInvoiceFormValues, submit: boolean) => {
    setSaving(submit ? 'submit' : 'draft')
    try {
      let id = invoiceId
      if (id) {
        await updateInvoice({ id, body: toUpdateBody(values) }).unwrap()
        if (files.length) await addDocuments({ id, body: filesFormData(files) }).unwrap()
      } else {
        const created = await createInvoice(toCreateFormData(values, purchaseOrderId, (carried ?? []).map((doc) => doc.id), files)).unwrap()
        id = created.id
        setSavedId(id)
      }
      setFiles([])
      if (submit) await runAction({ id, action: 'submit' }).unwrap()
      success(`${submit ? 'Sent for approval' : 'Draft saved'}. The PDF is being generated; we'll notify you when it is ready.`)
      router.push(`${PURCHASE_INVOICES_URL}?open=${id}`)
    } catch (error) {
      failure(error, submit ? 'Could not send the invoice for approval' : 'Could not save the draft')
    } finally {
      setSaving(null)
    }
  }

  const busy = saving !== null
  /** This form's own address, to come back to from the cost center screen. */
  const returnHere = editId ? withQueryParam(`${PURCHASE_INVOICES_URL}/new`, 'edit', String(editId)) : purchaseOrderId ? withQueryParam(`${PURCHASE_INVOICES_URL}/new`, 'purchaseOrderId', String(purchaseOrderId)) : `${PURCHASE_INVOICES_URL}/new`
  const costCenterSource: CostCenterSource = {
    options: costCenters,
    loading: loadingCostCenters,
    addHref: `/dashboard/finance/cost-center/new?returnTo=${encodeURIComponent(returnHere)}`,
    onAdd: () => invoiceDraft.save({ values: getValues(), files, partner, carried }),
  }
  const statusMeta = PURCHASE_INVOICE_STATUS_META[detail?.status ?? 'DRAFT']
  const loadFailed = isNew ? poError : detailError || (detail && !detail.can.edit)

  if (loadFailed) {
    return (
      <Container size="full" className="py-4 sm:py-8">
        <div className="py-16 text-center">
          <p className="font-medium text-danger-600">
            {isNew ? 'Could not load this purchase order.' : detail ? 'This invoice can no longer be edited.' : 'Could not load this purchase invoice.'}
          </p>
          <Link href={PURCHASE_INVOICES_URL} className="mt-3 inline-block text-sm text-primary-600 hover:underline">
            Back to purchase invoices
          </Link>
        </div>
      </Container>
    )
  }

  if ((!isNew && loadingDetail) || (isNew && !isBill && !hydrated.current && !(po && supplier && invoiceable))) {
    return (
      <Container size="full" className="py-4 sm:py-8">
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      </Container>
    )
  }

  return (
    <Container size="full" className="py-4 sm:py-8">
      <form noValidate onSubmit={handleSubmit((values) => persist(values, true), onInvalid)} className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">{isBill ? 'Bill' : 'Invoice'}</h1>
          <StatusBadge label={detail ? `${statusMeta.label} · ${detail.invoiceRef}` : 'DRAFT · INV# ASSIGNED ON SAVE'} tone={statusMeta.tone} />
          <span className="rounded-full bg-secondary-100 px-2.5 py-0.5 text-xs font-semibold text-secondary-700">{isBill ? 'BILL' : 'PI'}</span>
          {purchaseOrderId && (
            <Link href={`/dashboard/procurement/purchase-orders/${purchaseOrderId}`} className="text-sm font-medium text-primary-600 underline-offset-2 hover:underline">
              {formatPoNo(purchaseOrderId)}
            </Link>
          )}
        </div>

        {isNew && urlPurchaseOrderId === null && !savedId && (
          <Section title="Purchase order" note="optional; pick one to invoice from its batches, leave it empty for a bill">
            <FormField label="Purchase order" htmlFor="invoice-po" hint="Its supplier becomes the partner, and you pick the batches to invoice">
              <SearchableSelect<PurchaseOrderListItem>
                id="invoice-po"
                value={pickedPo}
                onChange={pickPurchaseOrder}
                options={poOptions?.data ?? []}
                getKey={(item) => item.id}
                getLabel={(item) => `${item.poNo} ${item.supplier.name}`}
                renderOption={(item) => (
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-medium">
                      {item.poNo} <span className="font-normal text-text-secondary">· {item.supplier.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-text-muted">{DESTINATION_LABEL[item.destination]}</span>
                  </span>
                )}
                search={poSearch}
                onSearchChange={setPoSearch}
                loading={loadingPos}
                placeholder="No purchase order"
                searchPlaceholder="PO number or supplier..."
                emptyText="No approved purchase order matches."
                footer={pickedPo ? (close) => (
                  <button type="button" onClick={() => { close(); pickPurchaseOrder(null) }} className="block w-full rounded-md px-2 pb-1 pt-2 text-left text-sm font-medium text-primary-600 hover:underline">
                    Clear purchase order
                  </button>
                ) : undefined}
              />
            </FormField>
          </Section>
        )}

        <Section title="Partner" note={isBill ? 'who is billing us' : "the purchase order's supplier"}>
          <FormField label="Partner" htmlFor="partner" required error={errors.partnerId?.message}>
            <PartnerSelect id="partner" selected={partner} error={errors.partnerId?.message} onSelect={isBill ? pickPartner : () => undefined} disabled={!isBill} />
          </FormField>
          {partner && <PartnerChips partner={partner} />}
        </Section>

        {!isBill && isNew && !savedId && (
          <Section title="Batches" note="the batches with a final packaging list to invoice from; units already invoiced are left out">
            <FormField label="Batches" htmlFor="invoice-batches" hint="Each batch's units come from all of its final packaging lists">
              <SearchableSelect<InvoiceableBatch>
                id="invoice-batches"
                multiple
                value={batches}
                onChange={pickBatches}
                options={invoiceable ?? []}
                getKey={(batch) => batch.id}
                getLabel={(batch) => batch.label}
                renderValue={() => (batches.length ? batches.map((batch) => batch.label).join(', ') : 'Select batches')}
                renderOption={(batch) => (
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-medium">{batch.label}</span>
                    <span className="text-xs text-text-secondary">{batchSummary(batch)}</span>
                  </span>
                )}
                placeholder="Select batches"
                emptyText="No batch of this purchase order has a final packaging list left to invoice."
              />
            </FormField>
          </Section>
        )}

        <Section title="Invoice & shipment">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Reference No" htmlFor="invoiceNo" required error={errors.invoiceNo?.message}>
              <Input id="invoiceNo" autoComplete="off" className="rounded-lg" placeholder="INV-10442" {...register('invoiceNo')} />
            </FormField>
            <FormField label="Invoice Date" htmlFor="invoiceDate" required error={errors.invoiceDate?.message}>
              <Controller
                control={control}
                name="invoiceDate"
                render={({ field }) => <SingleDatePicker id="invoiceDate" value={field.value} onChange={field.onChange} error={errors.invoiceDate?.message} />}
              />
            </FormField>
            <FormField
              label={
                <>
                  Destination <span className="text-[0.7rem] font-normal normal-case tracking-normal text-text-muted">(Marketplace)</span>
                </>
              }
              htmlFor="marketplaceId"
              hint={isBill ? undefined : 'Set by the purchase order'}
            >
              <SelectShell>
                <Select
                  id="marketplaceId"
                  className="appearance-none rounded-lg pr-9"
                  disabled={!isBill}
                  options={[{ value: '', label: 'Select destination' }, ...(marketplaces ?? []).map((m) => ({ value: String(m.id), label: m.name }))]}
                  {...register('marketplaceId')}
                />
              </SelectShell>
            </FormField>
            <FormField label="Currency" htmlFor="currency" hint={isBill ? undefined : 'Set by the purchase order'}>
              {isBill ? (
                <SelectShell>
                  <Select id="currency" className="appearance-none rounded-lg pr-9" options={currencyOptions(currency)} {...register('currency')} />
                </SelectShell>
              ) : (
                <Input id="currency" readOnly tabIndex={-1} className="rounded-lg bg-secondary-50" value={currency} />
              )}
            </FormField>
            <GstTypeField id="invoice" value={gst.type} onChange={gst.changeType} error={errors.gstType?.message} />
          </div>
          <FormField label="Remarks" htmlFor="remarks" className="mt-4" error={errors.remarks?.message}>
            <MentionField control={control} name="remarks" scope="purchase-invoice" id="remarks" rows={2} className="rounded-lg" placeholder="Goods invoice for the September batch. Type @ to mention someone." />
          </FormField>
        </Section>

        <InvoiceItemsSection
          control={control}
          register={register}
          errors={errors}
          currency={currency}
          poNo={purchaseOrderId ? formatPoNo(purchaseOrderId) : ''}
          invoiceNo={watch('invoiceNo')}
          costCenters={costCenterSource}
          poLines={po ? linesFromPurchaseOrder(po) : []}
          platform={po?.platform}
          gst={gst}
        />

        <InvoiceCategoriesSection control={control} register={register} errors={errors} costCenters={costCenterSource} gst={gst} />

        <InvoiceExpensesSection control={control} register={register} errors={errors} costCenters={costCenterSource} />
        <InvoiceExpensesSection kind="refunds" control={control} register={register} errors={errors} costCenters={costCenterSource} />
        <InvoiceTotalsSection control={control} currency={currency} />

        {po && <PoPackagingListsPanel purchaseOrderId={po.id} poNo={po.poNo} />}

        {po && <PoPaymentsPanel purchaseOrderId={po.id} poNo={po.poNo} currency={po.currency} payment={po.payment} invoiceTotal={totals.amount} />}

        <Section title="Upload documents" note="documents of the purchase order's payment requests are carried over">
          {shownDocuments.length > 0 && (
            <div className="mb-3">
              <DocumentChips documents={shownDocuments} onRemove={removeShown} removingId={removingId} documentPath={documentPath} />
            </div>
          )}
          <FileDropzone multiple files={files} onChange={setFiles} disabled={busy} />
        </Section>

        <div className="flex flex-wrap items-center justify-end gap-2 pb-4">
          <Link href={PURCHASE_INVOICES_URL} className="mr-auto px-2 text-sm font-medium text-text-secondary hover:underline sm:mr-2">
            Cancel
          </Link>
          <Button type="button" variant="outline" disabled={busy} isLoading={saving === 'draft'} onClick={handleSubmit((values) => persist(values, false), onInvalid)}>
            Save draft
          </Button>
          <Button type="submit" disabled={busy} isLoading={saving === 'submit'}>
            Process For Approval
          </Button>
        </div>
      </form>
    </Container>
  )
}
