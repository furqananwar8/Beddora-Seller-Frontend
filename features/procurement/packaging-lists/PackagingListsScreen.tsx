'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { FILL_TOGGLE, FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { ExportExcelButton } from '@/components/export-button/ExportExcelButton'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { RowActionsMenu, type RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { Tabs } from '@/design-system/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useDeletePackagingListMutation, useGetContainerRequestRecipientsQuery, useGetPackagingListsQuery, useGetPackagingListSummaryQuery, useRequestContainerMutation, type ContainerFilter, type NotifiedPerson, type PackagingListItem, type PackagingListKind } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { CONTAINER_ROUTES } from '../containers/routes'
import { partnerProfileHref, purchaseOrderHref } from '@/utils/entityLinks'
import { NamesPreview } from '../shared/NamesPreview'
import { usePackagingListPdfDownload } from './usePackagingListPdfDownload'
import { containerLabel, formatPoNo, newPackagingListHref } from '../shared/poMeta'

const BASE = '/dashboard/procurement/packaging-lists'
import { usePageSize } from '@/hooks/usePageSize'
const PAGE_SIZE = 20
const CELL = 'text-center align-middle'
const COLUMNS = 9

interface Filters extends Record<string, unknown> {
  search: string
  container: ContainerFilter
}

const DEFAULT_FILTERS: Filters = { search: '', container: 'ALL' }

const CONTAINER_OPTIONS: Array<{ value: ContainerFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'NONE', label: 'Unassigned container' },
]

const qty = (value: number) => value.toLocaleString('en-CA')
const kg = (value: number) => `${value.toLocaleString('en-CA', { maximumFractionDigits: 1 })} kg`

export const PackagingListsScreen: React.FC = () => {
  const router = useRouter()
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const pathname = usePathname()
  const params = useSearchParams()
  const ability = useAppAbility()
  const canWrite = ability.can('write', 'procurement:packaging-lists')
  const canAssign = canWrite || ability.can('write', 'containers:containers')
  const { success, failure } = useApiFeedback()

  // "View packaging lists" on a purchase order narrows this list to that PO
  const poParam = Number(params.get('purchaseOrderId'))
  const purchaseOrderId = Number.isInteger(poParam) && poParam > 0 ? poParam : undefined

  const [page, setPage] = useState(1)
  // Tentative lists are drafted from Ready to ship POs; Packaging list holds the ones converted to final (the only ones that go in a container)
  const kind: PackagingListKind = params.get('tab') === 'tentative' ? 'TENTATIVE' : 'FINAL'
  const switchTab = (next: PackagingListKind) => {
    const query = new URLSearchParams(params.toString())
    if (next === 'TENTATIVE') query.set('tab', 'tentative')
    else query.delete('tab')
    setPage(1)
    router.replace(query.size ? `${pathname}?${query}` : pathname)
  }

  const pageSize = usePageSize(PAGE_SIZE)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { applied, draft, setDraft, changed } = filters
  const debouncedSearch = applied.search.trim()
  const { data, isLoading, isFetching, isError } = useGetPackagingListsQuery({ page, limit: pageSize, search: debouncedSearch, purchaseOrderId, kind, container: kind === 'FINAL' ? applied.container : 'ALL' })
  const { data: summary } = useGetPackagingListSummaryQuery()

  const [requesting, setRequesting] = useState<PackagingListItem | null>(null)
  const [requestContainer, { isLoading: requestBusy }] = useRequestContainerMutation()
  const [requested, setRequested] = useState<{ plNo: string; containerNo: string; notified: NotifiedPerson[] } | null>(null)
  const { data: willNotify, isLoading: willNotifyLoading } = useGetContainerRequestRecipientsQuery(undefined, { skip: requesting === null })
  const [deleting, setDeleting] = useState<PackagingListItem | null>(null)
  const [deleteList, { isLoading: deletingBusy }] = useDeletePackagingListMutation()

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await deleteList(deleting.id).unwrap()
      success(`${deleting.plNo} deleted; its units are available again`)
      setDeleting(null)
    } catch (error) {
      failure(error, 'Could not delete the packaging list')
    }
  }

  const confirmRequest = async () => {
    if (!requesting) return
    try {
      const container = await requestContainer({ packagingListId: requesting.id }).unwrap()
      setRequested({ plNo: requesting.plNo, containerNo: container.containerNo, notified: container.notified })
      setRequesting(null)
    } catch (error) {
      failure(error, 'Could not request a container')
    }
  }

  const { download: downloadPdf } = usePackagingListPdfDownload()
  const download = (row: PackagingListItem) => downloadPdf(row.id)

  const actionsFor = (row: PackagingListItem): RowActionItem[] => {
    // A list in a container has shipped: its lines stay as they are until it is taken out
    // (a tentative list keeps changing while its container is booked, and the container follows)
    const shipped = row.container && !row.canEditFinal && (row.kind === 'FINAL' || row.container.status !== 'BOOKED' && row.container.status !== 'NOT_BOOKED') ? `In ${containerLabel(row.container)}; its quantities are locked` : undefined
    return [
      { key: 'view', label: 'View packaging list', onSelect: () => router.push(`${BASE}/${row.id}`) },
      ...(canWrite && row.kind === 'TENTATIVE' ? [{ key: 'convert', label: 'Convert to final', onSelect: () => router.push(`${BASE}/${row.id}?convert=1`), disabled: !row.container, disabledReason: 'Request a container first' }] : []),
      ...(canWrite ? [{ key: 'edit', label: 'Edit quantities', onSelect: () => router.push(`${BASE}/${row.id}?edit=1`), disabled: Boolean(shipped), disabledReason: shipped }] : []),
            // Only a tentative list can ask for a container (the placeholder is filled in later; the list is then converted to final)
      ...(canAssign && !row.container && row.kind === 'TENTATIVE' ? [{ key: 'request', label: 'Request container', onSelect: () => setRequesting(row) }] : []),
      ...(row.container ? [{ key: 'container', label: `Open ${containerLabel(row.container)}`, onSelect: () => router.push(CONTAINER_ROUTES.detail(row.container!.id)) }] : []),
      { key: 'pdf', label: 'Download PDF', onSelect: () => void download(row) },
      ...(canWrite ? [{ key: 'delete', label: 'Delete list', tone: 'danger' as const, onSelect: () => setDeleting(row), disabled: Boolean(row.container), disabledReason: row.container ? `In ${containerLabel(row.container)}; take it out of the container first` : undefined }] : []),
    ]
  }

  const clearPurchaseOrder = () => router.replace(kind === 'TENTATIVE' ? `${pathname}?tab=tentative` : pathname)
  const tabs = [
    { id: 'TENTATIVE', label: `Tentative Packaging List${summary ? ` (${summary.tentative})` : ''}` },
    { id: 'FINAL', label: `Packaging List${summary ? ` (${summary.final})` : ''}` },
  ]
  const rows = data?.data ?? []

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Packaging lists</h1>
            {purchaseOrderId && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary-100 py-0.5 pl-3 pr-1 text-sm text-secondary-700">
                Purchase order <strong className="font-semibold">{formatPoNo(purchaseOrderId)}</strong>
                <button type="button" onClick={clearPurchaseOrder} aria-label="Show all packaging lists" className="rounded-full px-1.5 text-text-muted hover:bg-secondary-200 hover:text-text-primary">
                  ×
                </button>
              </span>
            )}
          </div>
          {summary && (
            <p className="text-sm text-text-muted">
              {kind === 'TENTATIVE'
                ? `${summary.tentative} tentative ${summary.tentative === 1 ? 'list' : 'lists'} · request a container for one, then convert it to final`
                : `${summary.final} packaging ${summary.final === 1 ? 'list' : 'lists'} · ${summary.withoutContainer} without a container`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportExcelButton report="packaging-lists" filters={{ search: debouncedSearch || undefined, purchaseOrderId, kind, container: kind === 'FINAL' ? applied.container : undefined }} noun="packaging lists export" paging={data} />
          {canWrite && kind === 'TENTATIVE' && (
            <Link href={newPackagingListHref(purchaseOrderId)} className="ds-button ds-button-primary ds-button-sm">
              + New tentative packaging list
            </Link>
          )}
        </div>
      </div>

      <div className="mb-4 max-w-full overflow-x-auto">
        <Tabs items={tabs} activeTab={kind} onChange={(id) => switchTab(id as PackagingListKind)} />
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="pl-search">
              <input
                id="pl-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                placeholder="PL #, supplier, PO #, SKU, UPC or ASIN"
                className="ds-input ds-input-default rounded-lg"
              />
            </FormField>
          </FilterItem>
          {kind === 'FINAL' && (
          <FilterItem wide>
            <FormField label="Container">
              <SegmentedToggle<ContainerFilter>
                ariaLabel="Container"
                value={draft.container}
                onChange={(v) => setDraft('container', v)}
                options={CONTAINER_OPTIONS}
                className={cn(FILL_TOGGLE, changed.has('container') && 'ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          )}
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        {/* Fitted to the window, so the sideways scrollbar is in view without scrolling the page down to it */}
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-340px)] overflow-auto">
          <Table className="min-w-full" wrapperClassName="overflow-visible">
            <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
              <TableRow>
                <TableHead className={CELL}>PL #</TableHead>
                <TableHead className={cn(CELL, 'min-w-[160px]')}>Supplier(s)</TableHead>
                <TableHead className={cn(CELL, 'min-w-[120px]')}>PO(s)</TableHead>
                <TableHead className={CELL}>SKUs</TableHead>
                <TableHead className={CELL}>Units</TableHead>
                <TableHead className={CELL}>Cartons</TableHead>
                <TableHead className={CELL}>CBM</TableHead>
                <TableHead className={CELL}>Gross wt</TableHead>
                <TableHead className={CELL}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={COLUMNS}>
                    <div className="flex justify-center py-12">
                      <Spinner />
                    </div>
                  </TableCell>
                </TableRow>
              ) : isError || rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={COLUMNS}>
                    <div className={isError ? 'py-12 text-center font-medium text-danger-600' : 'py-12 text-center text-text-muted'}>
                      {isError ? 'Could not load packaging lists.' : debouncedSearch || purchaseOrderId || filters.appliedCount > 0 ? 'No packaging list matches.' : kind === 'TENTATIVE' ? 'No tentative packaging lists yet. Create one from a batch that is in production.' : 'No packaging lists yet. Convert a tentative packaging list to final to see it here.'}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id} className="hover:bg-secondary-50">
                    <TableCell className={cn(CELL, 'whitespace-nowrap font-semibold text-text-primary')}>{row.plNo}</TableCell>
                    <TableCell className={CELL}>
                      <NamesPreview
                        items={row.suppliers.map((supplier) => ({ label: supplier.name, href: partnerProfileHref(supplier.id), value: qty(supplier.skuCount), detail: `${qty(supplier.units)} units on this list` }))}
                        title={`${row.plNo} · Suppliers`}
                        valueLabel="SKUs"
                      />
                    </TableCell>
                    <TableCell className={cn(CELL, 'text-xs')}>
                      <NamesPreview
                        items={row.purchaseOrders.map((po) => ({ label: po.poNo, href: purchaseOrderHref(po.id), value: qty(po.skuCount), detail: `${qty(po.units)} units on this list` }))}
                        title={`${row.plNo} · Purchase orders`}
                        valueLabel="SKUs"
                        itemClassName="font-mono"
                      />
                    </TableCell>
                    <TableCell className={cn(CELL, 'tabular-nums')}>{row.skuCount}</TableCell>
                    <TableCell className={cn(CELL, 'tabular-nums')}>{qty(row.units)}</TableCell>
                    <TableCell className={cn(CELL, 'tabular-nums')}>{qty(row.cartons)}</TableCell>
                    <TableCell className={cn(CELL, 'font-mono text-xs')}>{row.cbm.toFixed(2)}</TableCell>
                    <TableCell className={cn(CELL, 'whitespace-nowrap tabular-nums')}>{kg(row.grossWeightKg)}</TableCell>
                    <TableCell className={CELL}>
                      <RowActionsMenu label={row.plNo} items={actionsFor(row)} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="packaging lists" />}
      </div>


      <ConfirmDialog
        isOpen={requesting !== null}
        title={`Request a container for ${requesting?.plNo ?? 'this list'}`}
        confirmLabel="Request container"
        busy={requestBusy}
        onConfirm={confirmRequest}
        onClose={() => setRequesting(null)}
      >
        <p>A placeholder container carrying this list appears on Containers, and the people below fill in its details there.</p>
        <div className="mt-3">{willNotifyLoading ? <Spinner /> : <NotifiedList people={willNotify ?? []} heading="Will be notified" />}</div>
      </ConfirmDialog>

      <Modal isOpen={requested !== null} onClose={() => setRequested(null)} title={`${requested?.containerNo ?? 'Container'} requested`} size="sm">
        <div className="text-sm text-text-secondary">
          <p>Request received. A placeholder container now carries {requested?.plNo}.</p>
          <div className="mt-3">
            <NotifiedList people={requested?.notified ?? []} heading="Notified" />
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="button" onClick={() => setRequested(null)}>
            Done
          </Button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={deleting !== null} title={`Delete ${deleting?.plNo ?? 'list'}`} confirmLabel="Delete list" tone="danger" busy={deletingBusy} onConfirm={confirmDelete} onClose={() => setDeleting(null)}>
        <p>
          Its {deleting ? qty(deleting.units) : ''} units go back to {deleting?.purchaseOrders.map((po) => po.poNo).join(', ')} and can be packed again. A PO that was ready to ship goes back to in progress.
        </p>
      </ConfirmDialog>
    </Container>
  )
}

/** The people a notification reaches, or why there are none. */
function NotifiedList({ people, heading }: { people: NotifiedPerson[]; heading: string }) {
  const others = people.filter((person) => !person.isYou)
  if (others.length === 0 && people.length > 0) return <p>You are the only person set to be notified, so no message is sent.</p>
  if (others.length === 0)
    return (
      <p>
        No one is configured to be notified - set recipients in{' '}
        <Link href="/dashboard/settings/approvals" className="font-semibold text-blue-600 hover:underline">
          Approvals &gt; Notifications
        </Link>
        .
      </p>
    )
  return (
    <div>
      <p className="font-semibold text-text-primary">{heading} ({others.length})</p>
      <ul className="mt-1 list-disc pl-5">
        {others.map((person) => (
          <li key={person.id}>{person.name}</li>
        ))}
      </ul>
    </div>
  )
}
