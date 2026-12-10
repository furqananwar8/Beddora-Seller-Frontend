'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { ReasonDialog } from '@/components/reason-dialog/ReasonDialog'
import { FILL_TOGGLE, FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { useReportExport } from '@/hooks/useReportExport'
import { Button } from '@/design-system/buttons'
import { PoImportButton } from './import/PoImportButton'
import {
  useGetPurchaseOrderFilterOptionsQuery,
  useGetProcurementPurchaseOrdersQuery,
  useGetProcurementPurchaseOrderSummaryQuery,
  useSetPurchaseOrderOpenMutation,
  type EtdAlertLevel,
  type PaymentState,
  type PoDestination,
  type PoStatus,
  type PurchaseOrderListItem,
} from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { DESTINATION_LABEL, PAYMENT_META, PO_STATUS_META, newPaymentRequestHref } from '../shared/poMeta'
import { PoPackagingListsModal } from '../shared/PoPackagingLists'
import { PoPaymentRequestsModal } from '../shared/PoPaymentRequests'
import { usePoPdfDownload } from '../shared/usePoPdfDownload'
import { PO_LEGEND_CLOSED_HEIGHT, PoLegend } from './PoLegend'
import { poListFromAddress } from './dashboard/poListLink'
import { NewPurchaseInvoiceModal } from '../purchase-invoices/NewPurchaseInvoiceModal'
import { PurchaseOrdersTable } from './PurchaseOrdersTable'
import { usePoActions } from './usePoActions'

const BASE = '/dashboard/procurement/purchase-orders'
import { usePageSize } from '@/hooks/usePageSize'
const PAGE_SIZE = 20

type AlertFilter = Exclude<EtdAlertLevel, 'NONE'>
type OpenFilter = 'ALL' | 'OPEN' | 'CLOSED'

interface Filters extends Record<string, unknown> {
  search: string
  colors: string[]
  supplierIds: number[]
  destinations: PoDestination[]
  statuses: PoStatus[]
  paymentStatuses: PaymentState[]
  etd: DateRangeValue
  etdAlerts: AlertFilter[]
  open: OpenFilter
}

const DEFAULT_FILTERS: Filters = {
  search: '',
  colors: [],
  supplierIds: [],
  destinations: [],
  statuses: [],
  paymentStatuses: [],
  etd: { startDate: null, endDate: null },
  etdAlerts: [],
  open: 'ALL',
}

const strings = (values: string[] = []): FilterOption[] => values.map((value) => ({ value, label: value }))
const DESTINATIONS: FilterOption<PoDestination>[] = (['US', 'CA'] as const).map((value) => ({ value, label: DESTINATION_LABEL[value] }))
const STATUSES = (Object.keys(PO_STATUS_META) as PoStatus[]).map((value) => ({ value, label: PO_STATUS_META[value].label }))
const PAYMENTS = (Object.keys(PAYMENT_META) as PaymentState[]).map((value) => ({ value, label: PAYMENT_META[value].label }))
const ALERTS: FilterOption<AlertFilter>[] = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'SOON', label: '≤ 10 days' },
  { value: 'OK', label: '> 10 days' },
]
const OPEN_OPTIONS: Array<{ value: OpenFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'CLOSED', label: 'Closed' },
]

const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : undefined)

export const PoListScreen: React.FC = () => {
  const router = useRouter()
  const ability = useAppAbility()
  const canWrite = ability.can('write', 'procurement:purchase-orders')
  const canEdit = ability.can('write', 'procurement:purchase-orders.edit')
  const canDecide = ability.can('write', 'procurement:po-approval')
  const canViewPayments = ability.can('read', 'finance:payment-request')
  const canInvoice = ability.can('write', 'procurement:purchase-invoices')
  const canRequestPayments = ability.can('write', 'finance:payment-request')
  const pdf = usePoPdfDownload()
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE + PO_LEGEND_CLOSED_HEIGHT)
  const { start: startExport, isExporting } = useReportExport('purchase-orders')
  const decisions = usePoActions()
  const [approving, setApproving] = useState<PurchaseOrderListItem | null>(null)
  const [rejecting, setRejecting] = useState<PurchaseOrderListItem | null>(null)
  const [paymentsOf, setPaymentsOf] = useState<{ id: number; poNo: string } | null>(null)
  const [listsOf, setListsOf] = useState<{ id: number; poNo: string } | null>(null)
  const [invoicing, setInvoicing] = useState<{ id: number; poNo: string } | null>(null)
  const [deleting, setDeleting] = useState<PurchaseOrderListItem | null>(null)
  const { success, failure } = useApiFeedback()

  const [page, setPage] = useState(1)

  const pageSize = usePageSize(PAGE_SIZE)
  // Filters in the page address (a dashboard card opened the list) start applied; otherwise the defaults
  const addressFilters = poListFromAddress(useSearchParams())
  const initialFilters: Filters = { ...DEFAULT_FILTERS, ...addressFilters }
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1), initialFilters)
  const { applied, draft, setDraft, changed } = filters
  const debouncedSearch = applied.search.trim()

  // One source for the list query and the export, so they can't drift apart
  const listFilters = {
    colors: applied.colors,
    supplierIds: applied.supplierIds,
    destinations: applied.destinations,
    statuses: applied.statuses,
    paymentStatuses: applied.paymentStatuses,
    etdFrom: day(applied.etd.startDate),
    etdTo: day(applied.etd.endDate),
    etdAlerts: applied.etdAlerts,
    open: applied.open,
  }

  const { data, isLoading, isFetching, isError } = useGetProcurementPurchaseOrdersQuery({
    page,
    limit: pageSize,
    search: debouncedSearch,
    ...listFilters,
  })
  const { data: summary } = useGetProcurementPurchaseOrderSummaryQuery()
  const { data: options, isLoading: loadingOptions } = useGetPurchaseOrderFilterOptionsQuery()

  const [closing, setClosing] = useState<PurchaseOrderListItem | null>(null)
  const [setOpen, { isLoading: toggling }] = useSetPurchaseOrderOpenMutation()

  const changeOpen = async (row: PurchaseOrderListItem, isOpen: boolean) => {
    try {
      await setOpen({ id: row.id, isOpen }).unwrap()
      success(`${row.poNo} ${isOpen ? 'reopened' : 'closed'}`)
      setClosing(null)
    } catch (error) {
      failure(error, `Could not ${isOpen ? 'reopen' : 'close'} ${row.poNo}`)
    }
  }

  const supplierOptions: FilterOption<number>[] = (options?.suppliers ?? []).map(({ id, name }) => ({ value: id, label: name }))

  const filtered = Boolean(debouncedSearch) || filters.appliedCount > 0
  const box = (key: keyof Filters) => changed.has(key)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Purchase orders</h1>
          {summary && (
            <p className="text-sm text-text-muted">
              {summary.all} purchase {summary.all === 1 ? 'order' : 'orders'} · {summary.open} open · {summary.overdue} overdue
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* The whole filtered result, not the page on screen: built in the background and downloaded when ready */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isExporting}
            onClick={() =>
              void startExport('xlsx', { search: debouncedSearch || undefined, ...listFilters })
            }
          >
            {isExporting ? 'Exporting…' : 'Export Excel'}
          </Button>
          {canWrite && <PoImportButton />}
          {canWrite && (
            <Link href={`${BASE}/new`} className="ds-button ds-button-primary ds-button-sm">
              + New purchase order
            </Link>
          )}
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Pick any combination, then apply</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="po-search">
              <input
                id="po-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                placeholder="PO #, sheet PO #, supplier, contact, product or SKU"
                className="ds-input ds-input-default rounded-lg"
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Supplier" htmlFor="po-supplier">
              <FilterMultiSelect id="po-supplier" options={supplierOptions} value={draft.supplierIds} onChange={(v) => setDraft('supplierIds', v)} anyLabel="Any supplier" highlighted={box('supplierIds')} loading={loadingOptions} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Color" htmlFor="po-color">
              <FilterMultiSelect id="po-color" options={strings(options?.colors)} value={draft.colors} onChange={(v) => setDraft('colors', v)} anyLabel="Any color" highlighted={box('colors')} loading={loadingOptions} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Destination" htmlFor="po-destination">
              <FilterMultiSelect id="po-destination" options={DESTINATIONS} value={draft.destinations} onChange={(v) => setDraft('destinations', v)} anyLabel="Any destination" highlighted={box('destinations')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Status" htmlFor="po-status">
              <FilterMultiSelect id="po-status" options={STATUSES} value={draft.statuses} onChange={(v) => setDraft('statuses', v)} anyLabel="Any status" highlighted={box('statuses')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Payment status" htmlFor="po-payment">
              <FilterMultiSelect id="po-payment" options={PAYMENTS} value={draft.paymentStatuses} onChange={(v) => setDraft('paymentStatuses', v)} anyLabel="Any" highlighted={box('paymentStatuses')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="ERD">
              <div
                className={cn(
                  'rounded-lg [&>div]:block [&>div]:w-full [&>div>button]:h-10 [&>div>button]:w-full [&>div>button]:py-0 [&>div>button>span]:flex-1 [&>div>button>span]:text-left',
                  box('etd') && 'ring-1 ring-primary-500'
                )}
              >
                <DateRangePicker value={draft.etd} onChange={(range) => setDraft('etd', range)} showPresets={false} placeholder="Any date range" />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="ERD alert" htmlFor="po-alert">
              <FilterMultiSelect id="po-alert" options={ALERTS} value={draft.etdAlerts} onChange={(v) => setDraft('etdAlerts', v)} anyLabel="Overdue · ≤ 10 · > 10 days" highlighted={box('etdAlerts')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Open / Closed">
              <SegmentedToggle<OpenFilter> ariaLabel="Open or closed" value={draft.open} onChange={(v) => setDraft('open', v)} options={OPEN_OPTIONS} className={cn(FILL_TOGGLE, box('open') && 'ring-1 ring-primary-500')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        {/* Fitted to the window, so the sideways scrollbar is in view without scrolling the page down to it */}
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-420px)] overflow-auto">
          <PurchaseOrdersTable
            rows={data?.data ?? []}
            isLoading={isLoading}
            isError={isError}
            filtered={filtered}
            canWrite={canWrite}
            canEdit={canEdit}
            canDecide={canDecide}
            canViewPayments={canViewPayments}
            canInvoice={canInvoice}
            canRequestPayments={canRequestPayments}
            onCreatePaymentRequest={(row) => router.push(newPaymentRequestHref(row.id))}
            onCreatePurchaseInvoice={(row) => setInvoicing({ id: row.id, poNo: row.poNo })}
            onViewPackagingLists={(row) => setListsOf({ id: row.id, poNo: row.poNo })}
            onViewPayments={(row) => setPaymentsOf({ id: row.id, poNo: row.poNo })}
            onDownloadPdf={(row) => pdf.download(row.id)}
            pdfBusy={pdf.isExporting}
            onOpen={(row) => router.push(`${BASE}/${row.id}`)}
            onApprove={setApproving}
            onReject={setRejecting}
            onSubmit={(row) => void decisions.submit(row)}
            onDelete={setDeleting}
            onUnlock={(row) => void decisions.unlock(row)}
            onLock={(row) => void decisions.lock(row)}
            onReadyToShip={(row) => void decisions.readyToShip(row)}
            onClose={setClosing}
            onReopen={(row) => void changeOpen(row, true)}
            onFromRemaining={(row) => router.push(`${BASE}/new?fromRemaining=${row.id}`)}
            onDuplicate={(row) => router.push(`${BASE}/new?duplicateOf=${row.id}`)}
          />
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="purchase orders" />}
      </div>

      <PoLegend />

      <ReasonDialog
        isOpen={approving !== null}
        title={`Approve ${approving?.poNo ?? 'PO'}`}
        description={`Approving ${approving?.poNo ?? 'this PO'} (${approving?.supplier.name ?? ''}) moves it to In production and locks every field once the last approval is in. Your remarks are required and are shown on the PO.`}
        confirmLabel="Approve & lock"
        fieldLabel="Remarks"
        placeholder="e.g. Rates checked against the supplier quote"
        minLength={3}
        submitting={decisions.busy?.action === 'approve'}
        onConfirm={async (remarks) => {
          if (!approving) return false
          const done = await decisions.approve(approving, remarks)
          if (done) setApproving(null)
          return done
        }}
        onClose={() => setApproving(null)}
      />

      <ReasonDialog
        isOpen={rejecting !== null}
        title={`Reject ${rejecting?.poNo ?? 'PO'}?`}
        description="It goes back to draft. The person who raised it is notified with your reason, and it can only be approved after they submit it again."
        confirmLabel="Reject PO"
        placeholder="e.g. Production date conflicts with Q4 schedule"
        minLength={3}
        submitting={decisions.busy?.action === 'reject'}
        onConfirm={(reason) => (rejecting ? decisions.reject(rejecting, reason) : Promise.resolve(false))}
        onClose={() => setRejecting(null)}
      />

      <ConfirmDialog
        isOpen={deleting !== null}
        title={`Delete ${deleting?.poNo ?? 'PO'}`}
        confirmLabel="Delete PO"
        tone="danger"
        busy={decisions.busy?.action === 'delete'}
        onConfirm={async () => deleting && (await decisions.remove(deleting)) && setDeleting(null)}
        onClose={() => setDeleting(null)}
      >
        <p>
          <strong>{deleting?.poNo}</strong> ({deleting?.supplier.name}) is deleted for good, with its lines and timeline. A PO with a packaging list attached cannot be deleted.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={closing !== null}
        title={`Close ${closing?.poNo ?? 'PO'}`}
        confirmLabel="Close PO"
        tone="danger"
        busy={toggling}
        onConfirm={() => closing && void changeOpen(closing, false)}
        onClose={() => setClosing(null)}
      >
        <p>A closed PO takes no new packaging lists or payments and stops ERD reminders. Units not packed yet can move to a new PO with “Create PO from remaining”.</p>
      </ConfirmDialog>
      <PoPaymentRequestsModal purchaseOrder={paymentsOf} onClose={() => setPaymentsOf(null)} />
      <PoPackagingListsModal purchaseOrder={listsOf} onClose={() => setListsOf(null)} />
      <NewPurchaseInvoiceModal purchaseOrder={invoicing} onClose={() => setInvoicing(null)} />
    </Container>
  )
}
