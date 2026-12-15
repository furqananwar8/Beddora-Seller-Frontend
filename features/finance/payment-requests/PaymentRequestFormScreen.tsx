'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Container } from '@/components/layout'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { SingleDatePicker } from '@/components/single-date-picker/SingleDatePicker'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { Button } from '@/design-system/buttons'
import { Select } from '@/design-system/inputs'
import { ChoiceSelect } from '@/components/choice-select/ChoiceSelect'
import { Spinner } from '@/design-system/loaders'
import {
  FinanceDocument,
  PartnerOption,
  PaymentRequestDetail,
  useAddRequestDocumentsMutation,
  useCreatePaymentRequestMutation,
  useGetLeafCostCentersQuery,
  useGetFinanceMarketplacesQuery,
  useGetGstRatesQuery,
  useGetShipmentOptionQuery,
  useGetPartnerQuery,
  useGetPayablePurchaseOrdersQuery,
  useGetPaymentRequestQuery,
  useLazyCheckDuplicateInvoiceQuery,
  useLazyCheckPurchaseInvoiceQuery,
  type PayablePurchaseOrder,
  type PayableSample,
  type PurchaseInvoiceForPayment,
  type DuplicateInvoice,
  type ReferenceType,
  useRemoveRequestDocumentMutation,
  useSubmitPaymentRequestMutation,
  useUpdatePaymentRequestMutation,
} from '@/services/api/finance.api'
import { useGetProcurementPurchaseOrderQuery, useGetPurchaseInvoiceQuery, type ContainerItem } from '@/services/api/procurement.api'
import { FormField, scrollToFirstFieldError } from '../shared/FormField'
import { FormSection as Section } from '../shared/FormSection'
import { currencyOptions } from '../shared/currency'
import { formatCurrencyAmount, formatRequestNo, toDateInputValue } from '../shared/format'
import { REQUEST_STATUS_META } from '../shared/statusMeta'
import { useFinanceFeedback } from '../shared/useFinanceFeedback'
import { DocumentChips } from '../shared/DocumentChips'
import { SourceDocuments } from '../shared/SourceDocuments'
import { PartnerChips, PartnerSelect, toPartnerOption, withPartnerDetail } from './PartnerSelect'
import { PartnerPaymentInfo } from './PartnerPaymentInfo'
import { PayablePoSelect } from './PayablePoSelect'
import { SamplePaySelect, SelectedSamples } from './SamplesToPay'
import { PayableInvoiceSelect } from './PayableInvoiceSelect'
import { PoPaymentHistory } from './PoPaymentHistory'
import { PoTermsBreakdown } from './PoTermsBreakdown'
import { CarrierShipmentSelect } from './CarrierShipmentSelect'
import { FxConversionNote } from '../shared/FxConversionNote'
import { BrandField } from './BrandField'
import { ContainerSelect, containerRefOf } from './ContainerSelect'
import { RequestLinesSection } from './RequestLinesSection'
import { BatchModeToggle } from './batch/BatchModeToggle'
import { BatchPaymentRequestForm } from './batch/BatchPaymentRequestForm'
import { clearRequestDraft, peekRequestDraft, saveRequestDraft, withQueryParam } from './requestDraftStore'
import {
  PaymentRequestFormValues,
  PoLimit,
  REFERENCE_OPTIONS,
  emptyFormValues,
  filesFormData,
  hasNoInvoiceNo,
  isPoBased,
  gstSplitOf,
  linesFromDetail,
  makePaymentRequestSchema,
  toCreateFormData,
  toUpdateBody,
} from './schema'

const LIST_URL = '/dashboard/finance/payment-request'
const NEW_URL = `${LIST_URL}/new`
const PO_URL = '/dashboard/procurement/purchase-orders'
const PURCHASE_INVOICES_URL = '/dashboard/procurement/purchase-invoices'

const positiveParam = (value: string | null): number | null => {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

const toFormValues = (detail: PaymentRequestDetail): PaymentRequestFormValues => ({
  partnerId: String(detail.partner.id),
  referenceType: detail.referenceType,
  invoiceNo: detail.invoiceNo ?? '',
  purchaseOrder: detail.purchaseOrder,
  purchaseInvoiceId: detail.purchaseInvoiceId,
  shipments: detail.shipments ?? [],
  sampleIds: (detail.samples ?? []).map((sample) => sample.id),
  invoiceDate: toDateInputValue(detail.invoiceDate),
  dueDate: detail.dueDate ? toDateInputValue(detail.dueDate) : '',
  containerNo: detail.containerNo ?? '',
  platform: detail.platform ?? '',
  marketplaceId: detail.marketplaceId ? String(detail.marketplaceId) : '',
  currency: detail.currency,
  gstType: detail.gstType,
  lines: linesFromDetail(detail),
  remarks: detail.remarks ?? '',
})

const limitOf = (po: PayablePurchaseOrder): PoLimit => ({ currency: po.currency, amount: po.amount, leftToRequest: po.leftToRequest })

/**
 * Raise or edit a payment request (`?edit=`). Opened from a purchase order (`?purchaseOrderId=`), it starts as a
 * request against that PO: its supplier, currency and destination, which then cannot change. Paying one of our
 * purchase invoices locks them the same way, to the invoice's. Opened from a purchase invoice (`?purchaseInvoiceId=`),
 * it starts as a request paying that invoice: its supplier, number, date and expense are filled in.
 */
export const PaymentRequestFormScreen: React.FC = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = positiveParam(searchParams.get('edit'))
  const { success, failure, error: errorToast } = useFinanceFeedback()
  const newPartnerId = positiveParam(searchParams.get('partnerId'))
  /** Opened from a purchase order: prefill it, and "Back" returns there. */
  const fromPoId = editId === null ? positiveParam(searchParams.get('purchaseOrderId')) : null
  /** Opened from a purchase invoice: prefill it as the invoice being paid, and "Back" returns there. */
  const fromInvoiceId = editId === null ? positiveParam(searchParams.get('purchaseInvoiceId')) : null
  /** Opened from a PO or an invoice: the partner and what is paid against are fixed by it. */
  const presetLocked = fromPoId !== null || fromInvoiceId !== null
  /** Opened from a shipment: the request is for that shipment (the carrier is picked on the form). */
  const presetShipmentId = editId === null ? positiveParam(searchParams.get('shipmentId')) : null
  const wantsRestore = newPartnerId !== null || searchParams.get('restore') === '1'
  // Peek (not take) so a dev double-mount cannot lose it; it is cleared once applied.
  const [draft] = useState(() => (wantsRestore ? peekRequestDraft() : null))
  const [restored, setRestored] = useState(draft === null)

  /** Several requests for one partner at once; only when raising a new one on its own. */
  const [batchMode, setBatchMode] = useState(false)
  const [savedId, setSavedId] = useState<number | null>(null)
  const requestId = editId ?? savedId
  const { data: detail, isLoading: loadingDetail, isError: detailError } = useGetPaymentRequestQuery(requestId ?? 0, { skip: requestId === null })

  const { data: costCenters, isFetching: loadingCostCenters } = useGetLeafCostCentersQuery()
  const { data: marketplaces } = useGetFinanceMarketplacesQuery()
  const { data: gstRates = [] } = useGetGstRatesQuery()
  const [checkDuplicate] = useLazyCheckDuplicateInvoiceQuery()
  const [checkPurchaseInvoice] = useLazyCheckPurchaseInvoiceQuery()
  const [createRequest] = useCreatePaymentRequestMutation()
  const [updateRequest] = useUpdatePaymentRequestMutation()
  const [addDocuments] = useAddRequestDocumentsMutation()
  const [removeDocument] = useRemoveRequestDocumentMutation()
  const [submitRequest] = useSubmitPaymentRequestMutation()

  /** The picked purchase order with its open balance, which caps the request (resolved per submit). */
  const [pickedPo, setPickedPo] = useState<PayablePurchaseOrder | null>(null)
  const poLimit = pickedPo ? limitOf(pickedPo) : null
  /** What the ticked samples add up to: a sample request's amounts must equal it. */
  const [sampleTotal, setSampleTotal] = useState<number | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<PaymentRequestFormValues>({
    resolver: (values, context, options) => zodResolver(makePaymentRequestSchema(gstRates, sampleTotal))(values, context, options),
    defaultValues: emptyFormValues,
  })

  const [partner, setPartner] = useState<PartnerOption | null>(null)
  const [files, setFiles] = useState<File[]>([])
  const [fileError, setFileError] = useState<string | undefined>()
  const [duplicate, setDuplicate] = useState<(DuplicateInvoice & { invoiceNo: string }) | null>(null)
  /** The invoice number is one of our purchase invoices: shown, and blocking when it cannot be paid yet. */
  const [purchaseInvoice, setPurchaseInvoice] = useState<PurchaseInvoiceForPayment | null>(null)
  const [saving, setSaving] = useState<'draft' | 'submit' | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  /** Values waiting on "you are paying more than is left" before they are sent for approval. */
  const [excessPending, setExcessPending] = useState<PaymentRequestFormValues | null>(null)
  const uploadedCount = useRef(0)
  const hydrated = useRef(false)

  // A partner set from another record (a PO, a saved request) lacks its payment details until its full record loads
  const needsDetail = partner !== null && !partner.paymentDetails
  const { data: partnerDetail } = useGetPartnerQuery(partner?.id ?? 0, { skip: !needsDetail })
  const shownPartner: PartnerOption | null = partner && needsDetail ? withPartnerDetail(partner, partnerDetail) : partner

  const currency = watch('currency')
  const referenceType = watch('referenceType')
  const purchaseOrder = watch('purchaseOrder')
  const containerNo = watch('containerNo')
  const platform = watch('platform')
  const sampleIds = watch('sampleIds')
  const byPurchaseOrder = referenceType === 'PURCHASE_ORDER'
  const bySample = referenceType === 'SAMPLE'
  /** Paying against one of our purchase orders (samples that ride with it are part of its price). */
  const poBased = isPoBased(referenceType)
  /** A picked PO sets the currency and destination; they then follow it. */
  const poLocked = poBased && purchaseOrder !== null
  /** So does one of our purchase invoices that can be paid (the server applies its terms too). */
  const invoiceLocked = !poBased && purchaseInvoice !== null && !purchaseInvoice.blockedReason
  /** The PO being paid, directly or through one of its invoices: its earlier payments are listed. */
  const paidPo = byPurchaseOrder ? purchaseOrder : bySample ? null : (purchaseInvoice?.purchaseOrder ?? null)
  const termsLockedBy = poLocked ? 'Set by the purchase order' : invoiceLocked ? 'Set by the invoice' : null
  const invoiceNo = watch('invoiceNo')
  const lines = watch('lines')
  /** Before GST: what the PO and invoice limits and the exchange-rate note are about. */
  const total = gstSplitOf({ lines, gstType: watch('gstType') }, gstRates).net
  const existingDocuments: FinanceDocument[] = detail?.documents ?? []

  // Load an existing draft / rejected request into the form once.
  useEffect(() => {
    if (!editId || !detail || hydrated.current) return
    hydrated.current = true
    reset(toFormValues(detail))
    setPartner(toPartnerOption(detail.partner))
    // A saved request paying one of our invoices opens locked to it, as when the invoice was picked
    void runDuplicateCheck(String(detail.partner.id), detail.invoiceNo ?? '', detail.purchaseInvoiceId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, detail, reset])

  // Bring back what was typed before the detour to create a partner (after any edit hydration).
  useEffect(() => {
    if (restored || !draft) return
    if (editId && !hydrated.current) return
    reset(draft.values)
    setFiles(draft.files)
    setPartner(draft.partner)
    clearRequestDraft()
    setRestored(true)
  }, [restored, draft, editId, detail, reset])

  // Preselect the partner that was just created.
  const { data: newPartner } = useGetPartnerQuery(newPartnerId ?? 0, { skip: newPartnerId === null })
  const appliedNewPartner = useRef(false)
  useEffect(() => {
    if (!restored || !newPartner || appliedNewPartner.current) return
    if (editId && !hydrated.current) return
    appliedNewPartner.current = true
    pickPartner(toPartnerOption(newPartner))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, newPartner, editId, detail])

  // Opened from a shipment: a shipment request with that shipment ticked once the carrier's list shows it
  const appliedShipmentTab = useRef(false)
  useEffect(() => {
    if (!restored || presetShipmentId === null || appliedShipmentTab.current) return
    appliedShipmentTab.current = true
    switchReference('SHIPMENT')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, presetShipmentId])
  const { data: presetShipment } = useGetShipmentOptionQuery(presetShipmentId ?? 0, { skip: presetShipmentId === null })
  const appliedShipment = useRef(false)
  useEffect(() => {
    if (!restored || !presetShipment || appliedShipment.current) return
    appliedShipment.current = true
    setValue('shipments', [presetShipment], { shouldDirty: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, presetShipment])

  // Opened from a purchase order: its supplier, then the PO itself with its open balance
  const { data: fromPo } = useGetProcurementPurchaseOrderQuery(fromPoId ?? 0, { skip: fromPoId === null || draft !== null })
  const { data: fromSupplier } = useGetPartnerQuery(fromPo?.supplier.id ?? 0, { skip: !fromPo })
  // The PO being paid with its open balance: the one opened from, or a saved request's
  const balancePoNo = fromPo?.poNo ?? (byPurchaseOrder && purchaseOrder && !pickedPo ? purchaseOrder.poNo : null)
  const balancePartnerId = fromPo?.supplier.id ?? partner?.id ?? null
  const { data: poMatches } = useGetPayablePurchaseOrdersQuery({ partnerId: balancePartnerId ?? 0, search: balancePoNo ?? '' }, { skip: !balancePoNo || !balancePartnerId })
  /** Opened from a PO that takes no more requests (closed, fully paid or fully requested). */
  const fromPoUnpayable = Boolean(fromPo && poMatches && !poMatches.some((po) => po.poNo === fromPo.poNo))
  const appliedFromPo = useRef(false)
  useEffect(() => {
    if (!balancePoNo || !poMatches) return
    const match = poMatches.find((po) => po.poNo === balancePoNo)
    if (fromPo && fromSupplier && !appliedFromPo.current) {
      appliedFromPo.current = true
      pickPartner(toPartnerOption(fromSupplier))
      switchReference('PURCHASE_ORDER')
      if (match) pickPurchaseOrder(match)
    } else if (match && !fromPo) {
      setPickedPo(match)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [balancePoNo, poMatches, fromPo, fromSupplier])

  // Opened from a purchase invoice: its supplier, then the invoice itself as the one being paid
  const { data: fromInvoice } = useGetPurchaseInvoiceQuery(fromInvoiceId ?? 0, { skip: fromInvoiceId === null || draft !== null })
  const { data: invoiceSupplier } = useGetPartnerQuery(fromInvoice?.partner.id ?? 0, { skip: !fromInvoice })
  const appliedFromInvoice = useRef(false)
  useEffect(() => {
    if (!fromInvoice || !invoiceSupplier || !marketplaces || appliedFromInvoice.current) return
    appliedFromInvoice.current = true
    pickPartner(toPartnerOption(invoiceSupplier))
    switchReference('INVOICE')
    setValue('invoiceDate', toDateInputValue(fromInvoice.invoiceDate), { shouldDirty: true })
    // The expense the invoice is booked to starts the first line
    if (fromInvoice.costCenter) setValue('lines.0.costCenterId', String(fromInvoice.costCenter.id), { shouldDirty: true })
    // Naming the invoice finds it among ours: its currency and destination then lock to it
    pickInvoiceNo(fromInvoice.invoiceNo, fromInvoice.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromInvoice, invoiceSupplier, marketplaces])

  const returnHere = encodeURIComponent(editId ? withQueryParam(NEW_URL, 'edit', String(editId)) : NEW_URL)
  const addPartnerHref = `/dashboard/finance/partner-profile/new?returnTo=${returnHere}`
  const addCostCenterHref = `/dashboard/finance/cost-center/new?returnTo=${returnHere}`
  const stashDraft = () => saveRequestDraft({ values: getValues(), files, partner })

  // Back from creating a cost center: book the first line still without one (or the last) to the L4 just created
  const costCenterParam = positiveParam(searchParams.get('costCenterId'))
  const appliedCostCenter = useRef(false)
  useEffect(() => {
    if (!restored || appliedCostCenter.current || costCenterParam === null) return
    if (editId && !hydrated.current) return
    appliedCostCenter.current = true
    const lines = getValues('lines')
    const open = lines.findIndex((line) => !line.costCenterId)
    setValue(`lines.${open === -1 ? lines.length - 1 : open}.costCenterId`, String(costCenterParam), { shouldValidate: true, shouldDirty: true })
  }, [restored, costCenterParam, editId, detail, getValues, setValue])

  const runDuplicateCheck = async (partnerId: string, invoiceNo: string, purchaseInvoiceId: number | null = null) => {
    // Only invoices can be raised twice; a PO request has no invoice number
    if (!partnerId || !invoiceNo.trim() || hasNoInvoiceNo(getValues('referenceType'))) {
      setDuplicate(null)
      setPurchaseInvoice(null)
      return
    }
    void checkPurchaseInvoice({ partnerId: Number(partnerId), invoiceNo: invoiceNo.trim(), purchaseInvoiceId: purchaseInvoiceId ?? undefined }, false)
      .unwrap()
      .then(setPurchaseInvoice, () => setPurchaseInvoice(null))
    try {
      const found = await checkDuplicate({ partnerId: Number(partnerId), invoiceNo: invoiceNo.trim(), excludeId: requestId ?? undefined }, false).unwrap()
      setDuplicate(found ? { invoiceNo: invoiceNo.trim(), ...found } : null)
    } catch {
      setDuplicate(null)
    }
  }

  const pickPartner = (option: PartnerOption) => {
    // A PO belongs to one supplier and shipments to one carrier, so a different partner clears them
    if (option.id !== partner?.id) {
      setValue('purchaseOrder', null)
      // The first carrier picked keeps a shipment the request was opened with
      if (partner) setValue('shipments', [])
      setValue('sampleIds', [])
      setSampleTotal(null)
      setPickedPo(null)
    }
    setPartner(option)
    setValue('partnerId', String(option.id), { shouldValidate: true })
    setValue('currency', option.currency, { shouldValidate: true })
    void runDuplicateCheck(String(option.id), getValues('invoiceNo'))
  }

  const switchReference = (next: ReferenceType) => {
    // A PO on offer for its price is not necessarily one with samples to pay, so the pick starts over between those tabs
    if ((next === 'SAMPLE') !== (getValues('referenceType') === 'SAMPLE') && !presetLocked) {
      setValue('purchaseOrder', null)
      setValue('sampleIds', [])
      setSampleTotal(null)
      setPickedPo(null)
    }
    setValue('referenceType', next, { shouldDirty: true })
    if (hasNoInvoiceNo(next)) {
      setDuplicate(null)
      setPurchaseInvoice(null)
    } else void runDuplicateCheck(getValues('partnerId'), getValues('invoiceNo'))
  }

  const applyDestination = (code: 'US' | 'CA') => {
    const destination = marketplaces?.find((m) => m.code === code)
    if (destination) setValue('marketplaceId', String(destination.id), { shouldDirty: true })
  }

  /** A picked PO brings its currency and destination, which then stay locked to it. */
  const pickPurchaseOrder = (po: PayablePurchaseOrder) => {
    setPickedPo(po)
    setValue('purchaseOrder', { id: po.id, poNo: po.poNo }, { shouldValidate: true, shouldDirty: true })
    setValue('platform', po.platform, { shouldValidate: true, shouldDirty: true })
    setValue('currency', po.currency, { shouldValidate: true })
    applyDestination(po.destination)
  }

  // The invoice's currency and destination, once it is known to be one of ours that can be paid
  useEffect(() => {
    if (!invoiceLocked || !purchaseInvoice) return
    setValue('currency', purchaseInvoice.currency, { shouldValidate: true })
    if (purchaseInvoice.platform) setValue('platform', purchaseInvoice.platform, { shouldValidate: true })
    setValue('marketplaceId', purchaseInvoice.marketplaceId ? String(purchaseInvoice.marketplaceId) : '', { shouldDirty: true })
  }, [invoiceLocked, purchaseInvoice, setValue])

  /** Ticking a sample with no supplier picked yet brings its supplier (and the currency it is priced in) to the request. */
  const pickSampleSupplier = (supplier: PayableSample['supplier'], sampleCurrency: string) => {
    pickPartner(toPartnerOption(supplier))
    setValue('currency', sampleCurrency, { shouldValidate: true })
  }

  /** Ticking samples sets the request's amount: with a single amount it is their total. */
  const tickSamples = (ids: number[], total: number) => {
    setValue('sampleIds', ids, { shouldDirty: true, shouldValidate: true })
    setSampleTotal(total)
    if (getValues('lines').length === 1) setValue('lines.0.amount', total > 0 ? total.toFixed(2) : '', { shouldDirty: true, shouldValidate: true })
  }

  /** `invoiceId` is the purchase invoice picked from the list; a number typed in by hand carries none. */
  const pickInvoiceNo = (next: string, invoiceId: number | null = null) => {
    setValue('invoiceNo', next, { shouldValidate: true, shouldDirty: true })
    setValue('purchaseInvoiceId', invoiceId, { shouldDirty: true })
    void runDuplicateCheck(getValues('partnerId'), next, invoiceId)
  }

  // A PO prefilled from the link brings its brand too
  useEffect(() => {
    if (byPurchaseOrder && pickedPo) setValue('platform', pickedPo.platform, { shouldValidate: true })
  }, [byPurchaseOrder, pickedPo, setValue])

  // The PO's destination once the destination options have loaded (a prefilled PO may arrive first)
  useEffect(() => {
    if (byPurchaseOrder && poLocked && pickedPo && marketplaces) applyDestination(pickedPo.destination)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byPurchaseOrder, poLocked, pickedPo, marketplaces])

  // A shipment request has no container; its destination is the marketplace of the picked shipment(s), typed in only when none is picked
  const bySingleShipments = referenceType === 'SHIPMENT'
  const pickedShipments = watch('shipments')
  const shipmentMarketplace = bySingleShipments ? marketplaces?.find((m) => m.name === pickedShipments[0]?.marketplace) : undefined
  useEffect(() => {
    if (bySingleShipments && containerNo) setValue('containerNo', '', { shouldDirty: true })
    if (shipmentMarketplace) setValue('marketplaceId', String(shipmentMarketplace.id), { shouldDirty: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bySingleShipments, containerNo, shipmentMarketplace?.id])

  /** Without a purchase order or invoice the destination follows the container; otherwise theirs stays. */
  const pickContainer = (container: ContainerItem | null) => {
    setValue('containerNo', container ? containerRefOf(container) : '', { shouldValidate: true, shouldDirty: true })
    if (container && termsLockedBy === null) applyDestination(container.destination)
  }

  const removeExisting = async (doc: FinanceDocument) => {
    if (!requestId) return
    setRemovingId(doc.id)
    try {
      await removeDocument({ id: requestId, documentId: doc.id }).unwrap()
      uploadedCount.current = Math.max(0, uploadedCount.current - 1)
    } catch (error) {
      failure(error, 'Could not remove the document')
    } finally {
      setRemovingId(null)
    }
  }

  /** What this request asks for beyond what its invoice (earlier requests and PO advances taken off) or its PO has left. */
  const excessOver = (values: PaymentRequestFormValues): number => {
    const left = invoiceLocked && purchaseInvoice ? purchaseInvoice.leftToRequest : byPurchaseOrder && poLimit ? poLimit.leftToRequest : null
    return left === null ? 0 : Math.max(0, Math.round((gstSplitOf(values, gstRates).net - left) * 100) / 100)
  }

  /** Sending for approval more than the invoice has left asks first; saving a draft does not. */
  const submitForApproval = (values: PaymentRequestFormValues) => {
    if (excessOver(values) > 0) return setExcessPending(values)
    return persist(values, true)
  }

  const persist = async (values: PaymentRequestFormValues, submit: boolean, confirmExcess = false) => {
    setFileError(undefined)
    setSaving(submit ? 'submit' : 'draft')
    try {
      let id = requestId
      if (id) {
        await updateRequest({ id, body: toUpdateBody(values) }).unwrap()
        if (files.length) await addDocuments({ id, body: filesFormData(files) }).unwrap()
      } else {
        const created = await createRequest(toCreateFormData(values, files)).unwrap()
        id = created.id
        setSavedId(id)
        uploadedCount.current += files.length
      }
      if (id === requestId && files.length) uploadedCount.current += files.length
      setFiles([])

      if (submit) {
        const sent = await submitRequest({ id, confirmExcess }).unwrap()
        const names = [...new Set((sent.events ?? []).filter((e) => e.type === 'NOTIFIED').map((e) => (typeof e.payload?.name === 'string' ? e.payload.name : null)).filter(Boolean))]
        success(`Sent for approval. ${names.length ? names.join(' and ') : 'Approvers'} ${names.length > 1 ? 'have' : 'has'} been notified.`)
      } else {
        success('Draft saved')
      }
      router.push(`${LIST_URL}?open=${id}`)
    } catch (error) {
      failure(error, submit ? 'Could not send the request for approval' : 'Could not save the draft')
    } finally {
      setSaving(null)
    }
  }

  /** A failed validation says so and takes the user to the first field that needs fixing. */
  const invalidFiles = () => {
    setFileError(undefined)
    errorToast('Fill in all required fields')
    scrollToFirstFieldError()
  }
  const busy = saving !== null
  /** Paying one of our purchase invoices that is not approved yet, or already fully paid: the server refuses it too. */
  const invoiceBlocked = (referenceType !== 'PURCHASE_ORDER' && Boolean(purchaseInvoice?.blockedReason)) || fromPoUnpayable
  const editBlocked = editId !== null && detail && !detail.can.edit
  const statusMeta = REQUEST_STATUS_META[detail?.status ?? 'DRAFT']
  const backHref = fromPoId ? `${PO_URL}/${fromPoId}` : fromInvoiceId ? PURCHASE_INVOICES_URL : LIST_URL

  if (batchMode && editId === null && !presetLocked) return <BatchPaymentRequestForm onExit={() => setBatchMode(false)} />

  if (editId !== null && loadingDetail) {
    return (
      <Container size="full" className="py-4 sm:py-8">
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      </Container>
    )
  }

  if (editId !== null && (detailError || editBlocked)) {
    return (
      <Container size="full" className="py-4 sm:py-8">
        <div className="py-16 text-center">
          <p className="font-medium text-danger-600">{editBlocked ? 'This request can no longer be edited.' : 'Could not load this payment request.'}</p>
          <Link href={LIST_URL} className="mt-3 inline-block text-sm text-primary-600 hover:underline">
            Back to payment requests
          </Link>
        </div>
      </Container>
    )
  }

  return (
    <Container size="full" className="py-4 sm:py-8">

      <form
        noValidate
        onSubmit={handleSubmit(submitForApproval, invalidFiles)}
        className="mx-auto max-w-4xl space-y-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Payment Request Creation</h1>
          <StatusBadge label={requestId ? `${statusMeta.label} · ${formatRequestNo(requestId)}` : 'DRAFT'} tone={statusMeta.tone} />
          {fromInvoice && (
            <Link href={`${PURCHASE_INVOICES_URL}?open=${fromInvoice.id}`} className="text-sm font-medium text-primary-600 underline-offset-2 hover:underline">
              {fromInvoice.invoiceRef}
            </Link>
          )}
          {fromPo && (
            <Link href={backHref} className="text-sm font-medium text-primary-600 underline-offset-2 hover:underline">
              {fromPo.poNo}
            </Link>
          )}
          {editId === null && !presetLocked && !requestId && <BatchModeToggle checked={false} onChange={setBatchMode} disabled={busy} />}
        </div>

        <Section title="Partner" note="who is being paid">
          <FormField label="Partner" htmlFor="partner" required error={errors.partnerId?.message} hint={poLocked ? 'The purchase order’s supplier' : undefined}>
            <PartnerSelect
              id="partner"
              selected={shownPartner}
              error={errors.partnerId?.message}
              onSelect={pickPartner}
              addPartnerHref={addPartnerHref}
              onAddPartner={stashDraft}
              disabled={presetLocked}
            />
          </FormField>
          {shownPartner && (
            <>
              <PartnerChips partner={shownPartner} />
              <PartnerPaymentInfo partner={shownPartner} />
            </>
          )}
        </Section>

        <Section title={poBased ? 'Purchase order & shipment' : bySample ? 'Sample & shipment' : 'Invoice & shipment'}>
          <FormField label="Paying against" className="mb-4" hint={byPurchaseOrder ? 'Only approved, open purchase orders of this supplier with an amount left to pay are offered' : bySample ? 'Only paid samples that are not on a purchase order and not yet requested are offered' : undefined}>
            <SegmentedToggle<ReferenceType> ariaLabel="Paying against" value={referenceType} onChange={switchReference} options={REFERENCE_OPTIONS} disabled={presetLocked} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {referenceType === 'SHIPMENT' && (
              <FormField
                label="Shipment No"
                htmlFor="shipments"
                required
                error={errors.shipments?.message as string | undefined}
                hint="Shipments of one channel booked with this carrier; one invoice may cover several"
                className="col-span-full"
              >
                <Controller
                  control={control}
                  name="shipments"
                  render={({ field }) => (
                    <CarrierShipmentSelect id="shipments" partnerId={partner?.id ?? null} value={field.value} onChange={field.onChange} error={errors.shipments?.message as string | undefined} />
                  )}
                />
              </FormField>
            )}
            {bySample ? (
              <FormField label="Sample" htmlFor="sampleIds" required error={errors.sampleIds?.message as string | undefined} className="lg:col-span-2" hint="Paid samples only · picking one sets the supplier">
                <SamplePaySelect
                  id="sampleIds"
                  partnerId={partner?.id ?? null}
                  currency={currency}
                  excludeId={requestId ?? undefined}
                  value={sampleIds}
                  onChange={tickSamples}
                  onPickSupplier={pickSampleSupplier}
                  error={errors.sampleIds?.message as string | undefined}
                  disabled={busy}
                />
              </FormField>
            ) : byPurchaseOrder ? (
              <FormField label="Purchase order" htmlFor="purchaseOrder" required error={errors.purchaseOrder?.message as string | undefined} className="lg:col-span-2">
                <PayablePoSelect
                  id="purchaseOrder"
                  partnerId={partner?.id ?? null}
                  value={purchaseOrder}
                  onChange={pickPurchaseOrder}
                  error={errors.purchaseOrder?.message as string | undefined}
                  disabled={fromPoId !== null}
                />
              </FormField>
            ) : (
              <FormField label="Invoice No" htmlFor="invoiceNo" required error={errors.invoiceNo?.message} className={referenceType === 'SHIPMENT' ? 'lg:col-span-2' : undefined}>
                <PayableInvoiceSelect
                  id="invoiceNo"
                  partnerId={partner?.id ?? null}
                  value={invoiceNo}
                  onPick={(invoice) => pickInvoiceNo(invoice.invoiceNo, invoice.id)}
                  // Leaving the box with the picked number unchanged keeps the picked invoice
                  onOther={(typed) => pickInvoiceNo(typed, typed.trim().toLowerCase() === invoiceNo.trim().toLowerCase() ? getValues('purchaseInvoiceId') : null)}
                  error={errors.invoiceNo?.message}
                />
              </FormField>
            )}
            <FormField label={poBased || bySample ? 'Date' : 'Invoice Date'} htmlFor="invoiceDate" required error={errors.invoiceDate?.message}>
              <Controller
                control={control}
                name="invoiceDate"
                render={({ field }) => (
                  <SingleDatePicker id="invoiceDate" value={field.value} onChange={field.onChange} error={errors.invoiceDate?.message} />
                )}
              />
            </FormField>
            {!bySingleShipments && (
              <FormField label="Container #" htmlFor="containerNo" error={errors.containerNo?.message}>
                <ContainerSelect id="containerNo" value={containerNo} onChange={pickContainer} error={errors.containerNo?.message} />
              </FormField>
            )}
            {!bySample && (
              <BrandField
                id="platform"
                value={platform}
                onChange={(next) => setValue('platform', next as PaymentRequestFormValues['platform'], { shouldValidate: true, shouldDirty: true })}
                lockedBy={byPurchaseOrder && purchaseOrder ? 'the purchase order' : invoiceLocked && purchaseInvoice?.platform ? 'the purchase invoice' : null}
                required={byPurchaseOrder || (referenceType === 'INVOICE' && !containerNo)}
                error={errors.platform?.message}
              />
            )}
            <FormField
              label="Destination"
              htmlFor="marketplaceId"
              hint={termsLockedBy ?? (shipmentMarketplace ? 'Set by the shipment' : containerNo ? 'Set by the container' : 'Marketplace')}
            >
              <Controller
                control={control}
                name="marketplaceId"
                render={({ field }) => (
                  <ChoiceSelect
                    id="marketplaceId"
                    title="Destination"
                    value={field.value}
                    onChange={field.onChange}
                    options={[{ value: '', label: 'Select destination' }, ...(marketplaces ?? []).map((m) => ({ value: String(m.id), label: m.name }))]}
                    disabled={termsLockedBy !== null || Boolean(containerNo) || Boolean(shipmentMarketplace)}
                  />
                )}
              />
            </FormField>
            {byPurchaseOrder && (
              <FormField label="Payment terms" hint="Set by the purchase order: what the advance and the balance come to, and what is left to request" className="sm:col-span-2 lg:col-span-4">
                <PoTermsBreakdown purchaseOrder={pickedPo ?? null} />
              </FormField>
            )}
          </div>
          {fromPoUnpayable && fromPo && (
            <p role="alert" className="mt-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700">
              {fromPo.poNo} takes no more payment requests: it is closed, not approved yet, or already fully requested or paid.
            </p>
          )}
          {purchaseInvoice && !byPurchaseOrder && (
            <p
              role={purchaseInvoice.blockedReason ? 'alert' : undefined}
              className={
                purchaseInvoice.blockedReason
                  ? 'mt-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700'
                  : 'mt-3 rounded-lg border border-success-200 bg-success-50 px-4 py-3 text-success-700'
              }
            >
              {purchaseInvoice.blockedReason ? (
                `${purchaseInvoice.blockedReason}. A payment request cannot be raised for it.`
              ) : (
                <>
                  <span className="block text-lg font-semibold">
                    {formatCurrencyAmount(purchaseInvoice.currency, purchaseInvoice.leftToRequest)} left to pay
                  </span>
                  <span className="mt-0.5 block text-sm">
                    Purchase invoice {purchaseInvoice.invoiceRef} is {formatCurrencyAmount(purchaseInvoice.currency, purchaseInvoice.amount)} (approved)
                    {purchaseInvoice.amount > purchaseInvoice.leftToRequest &&
                      `, less ${formatCurrencyAmount(purchaseInvoice.currency, Math.round((purchaseInvoice.amount - purchaseInvoice.leftToRequest) * 100) / 100)} already requested or paid on it and its purchase order`}
                    .
                  </span>
                  {purchaseInvoice.poBalance && purchaseInvoice.purchaseOrder && (
                    <span className="mt-2 block border-t border-success-200 pt-2 text-sm">
                      <strong>
                        {formatCurrencyAmount(purchaseInvoice.currency, Math.max(0, Math.round((purchaseInvoice.poBalance.leftToRequest - total) * 100) / 100))}
                      </strong>{' '}
                      left on {purchaseInvoice.purchaseOrder.poNo} (worth {formatCurrencyAmount(purchaseInvoice.currency, purchaseInvoice.poBalance.amount)}) after this request; {formatCurrencyAmount(purchaseInvoice.currency, purchaseInvoice.poBalance.leftToRequest)} before it.
                    </span>
                  )}
                </>
              )}
            </p>
          )}
          {duplicate && !byPurchaseOrder && (
            <p role="alert" className="mt-3 rounded-lg border border-warning-300 bg-warning-50 px-3 py-2 text-sm text-warning-700">
              Invoice {duplicate.invoiceNo} already has request {formatRequestNo(duplicate.id)} for this partner.
              {duplicate.paidAmount > 0 && (
                <span className="mt-1 block">
                  {formatCurrencyAmount(duplicate.currency, duplicate.paidAmount)} of {formatCurrencyAmount(duplicate.currency, duplicate.amount)} already paid
                  {duplicate.remaining > 0 ? `, ${formatCurrencyAmount(duplicate.currency, duplicate.remaining)} still outstanding.` : ' (paid in full).'}
                </span>
              )}
            </p>
          )}
          {paidPo && <PoPaymentHistory purchaseOrder={paidPo} purchaseInvoice={byPurchaseOrder ? null : purchaseInvoice} excludeId={requestId} />}
          {bySample && (
            <SelectedSamples
              partnerId={partner?.id ?? null}
              currency={currency}
              excludeId={requestId ?? undefined}
              value={sampleIds}
              onChange={tickSamples}
              onPickSupplier={pickSampleSupplier}
              disabled={busy}
            />
          )}
        </Section>

        <RequestLinesSection
          control={control}
          register={register}
          setValue={setValue}
          errors={errors}
          currencyOptions={currencyOptions(currency)}
          currencyLockedBy={termsLockedBy}
          byPurchaseOrder={byPurchaseOrder}
          poLimit={byPurchaseOrder ? poLimit : null}
          termDays={shownPartner?.paymentTermDays ?? null}
          costCenters={costCenters}
          loadingCostCenters={loadingCostCenters}
          addCostCenterHref={addCostCenterHref}
          onAddCostCenter={stashDraft}
        />
        <FxConversionNote currency={currency} amount={total} stored={detail && detail.currency === currency ? detail : null} />

        <SourceDocuments
          purchaseOrderId={byPurchaseOrder ? purchaseOrder?.id : undefined}
          purchaseInvoiceId={byPurchaseOrder ? undefined : purchaseInvoice?.id}
          forPurchaseOrder={byPurchaseOrder}
          excludeId={requestId ?? undefined}
          className="space-y-3 rounded-lg border border-border bg-surface p-4"
        />

        <Section title="Upload documents">
          {existingDocuments.length > 0 && (
            <div className="mb-3">
              <DocumentChips documents={existingDocuments} onRemove={removeExisting} removingId={removingId} />
            </div>
          )}
          <FileDropzone
            multiple
            files={files}
            onChange={(next) => {
              setFiles(next)
              setFileError(undefined)
            }}
            error={fileError}
            disabled={busy}
          />
        </Section>

        <div className="flex flex-wrap items-center justify-end gap-2 pb-4">
          <Link href={backHref} className="mr-auto px-2 text-sm font-medium text-text-secondary hover:underline sm:mr-2">
            {fromPoId || fromInvoiceId ? 'Back' : 'Cancel'}
          </Link>
          <Button
            type="button"
            variant="outline"
            disabled={busy || invoiceBlocked}
            isLoading={saving === 'draft'}
            onClick={handleSubmit((values) => persist(values, false), invalidFiles)}
          >
            Save draft
          </Button>
          <Button type="submit" disabled={busy || invoiceBlocked} isLoading={saving === 'submit'}>
            Process For Approval
          </Button>
        </div>
      </form>
      <ConfirmDialog
        isOpen={excessPending !== null}
        title="Paying more than is left"
        confirmLabel="Continue"
        busy={saving === 'submit'}
        onClose={() => setExcessPending(null)}
        onConfirm={() => {
          const values = excessPending
          if (!values) return
          void persist(values, true, true).finally(() => setExcessPending(null))
        }}
      >
        {excessPending && !purchaseInvoice && poLimit && (
          <>
            {formatCurrencyAmount(poLimit.currency, poLimit.leftToRequest)} is left to request on this purchase order, worth {formatCurrencyAmount(poLimit.currency, poLimit.amount)}. This request is for{' '}
            {formatCurrencyAmount(excessPending.currency, gstSplitOf(excessPending, gstRates).net)}, an excess of {formatCurrencyAmount(poLimit.currency, excessOver(excessPending))}. Would you like to continue?
          </>
        )}
        {excessPending && purchaseInvoice && (
          <>
            Only {formatCurrencyAmount(purchaseInvoice.currency, purchaseInvoice.leftToRequest)} is left to pay on {purchaseInvoice.invoiceRef}. This request is for{' '}
            {formatCurrencyAmount(excessPending.currency, gstSplitOf(excessPending, gstRates).net)}, an excess of {formatCurrencyAmount(purchaseInvoice.currency, excessOver(excessPending))}. Would you like to continue?
          </>
        )}
      </ConfirmDialog>
    </Container>
  )
}
