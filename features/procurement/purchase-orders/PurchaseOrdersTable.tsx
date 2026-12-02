'use client'

import React from 'react'
import { PLATFORM_META } from '../shared/platformMeta'
import { RowActionsMenu, type RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { PurchaseOrderListItem } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { useColumnResize } from '@/hooks/useColumnResize'
import { ColumnResizeHandle, columnWidthStyle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { formatCalendarDay, formatCurrency } from '@/utils/format'
import { ExpandToggle, useExpandedRows } from '../shared/ProductSpecs'
import { ArdCell } from './ArdCell'
import { PoBatchesPanel } from './PoBatchesPanel'
import { ProductionDateCell } from './ProductionDateCell'
import { DESTINATION_LABEL, EtdBadge, OpenBadge, PaymentBadge, PoStatusBadge, canMarkReadyToShip, canRequestPayment, isApprovedPo } from '../shared/poMeta'

const CELL = 'text-center align-middle'
const COLUMNS = 19
const TOGGLE_WIDTH = 40

/** Frozen on the left at `left`: headers sit above body cells (z 20 vs 5), both under the sticky header row. */
const pinned = (left: number, width: number, header = false): React.CSSProperties => ({
  position: 'sticky',
  left,
  zIndex: header ? 20 : 5,
  ...columnWidthStyle(width),
})
/** Every header is forced to z-30 by a global rule, so the pinned ones are lifted above it (else the other headers slide over them). */
const PINNED_HEAD = '[&&&&]:!z-40 bg-surface'
const PINNED_CELL = 'bg-surface transition-colors group-hover/row:bg-secondary-50'

export interface PoRowActions {
  canWrite: boolean
  /** Holds the PO edit permission: may edit a PO, set its production date and its ARD. */
  canEdit: boolean
  /** Holds the PO approval permission. */
  canDecide: boolean
  /** May open Finance > Payment Requests. */
  canViewPayments: boolean
  /** May raise purchase invoices. */
  canInvoice: boolean
  /** May raise payment requests. */
  canRequestPayments: boolean
  onCreatePaymentRequest: (row: PurchaseOrderListItem) => void
  onCreatePurchaseInvoice: (row: PurchaseOrderListItem) => void
  onViewPackagingLists: (row: PurchaseOrderListItem) => void
  onViewPayments: (row: PurchaseOrderListItem) => void
  onDownloadPdf: (row: PurchaseOrderListItem) => void
  /** A PDF is being prepared; the action waits until it has downloaded. */
  pdfBusy: boolean
  onOpen: (row: PurchaseOrderListItem) => void
  onApprove: (row: PurchaseOrderListItem) => void
  onReject: (row: PurchaseOrderListItem) => void
  onSubmit: (row: PurchaseOrderListItem) => void
  onDelete: (row: PurchaseOrderListItem) => void
  onUnlock: (row: PurchaseOrderListItem) => void
  onLock: (row: PurchaseOrderListItem) => void
  onReadyToShip: (row: PurchaseOrderListItem) => void
  onClose: (row: PurchaseOrderListItem) => void
  onReopen: (row: PurchaseOrderListItem) => void
  onFromRemaining: (row: PurchaseOrderListItem) => void
  onDuplicate: (row: PurchaseOrderListItem) => void
}

function actionsFor(row: PurchaseOrderListItem, actions: PoRowActions): RowActionItem[] {
  const pending = row.status === 'PENDING_APPROVAL'
  const draft = row.status === 'DRAFT'
  const approved = isApprovedPo(row)
  const editable = row.isOpen && (!approved || row.unlocked)
  const editLockedReason = !row.isOpen ? 'Closed POs cannot be edited. Reopen it to make changes.' : 'Approved POs are locked. An approver can unlock it for editing.'
  const items: RowActionItem[] = [
    { key: 'view', label: 'View purchase order', onSelect: () => actions.onOpen(row) },
    { key: 'pdf', label: actions.pdfBusy ? 'Preparing PDF…' : 'Download PDF', disabled: actions.pdfBusy, onSelect: () => actions.onDownloadPdf(row) },
  ]
  if (approved) items.push({ key: 'lists', label: 'View packaging lists', onSelect: () => actions.onViewPackagingLists(row) })
  if (actions.canInvoice && approved) items.push({ key: 'invoice', label: 'Create purchase invoice', onSelect: () => actions.onCreatePurchaseInvoice(row) })
  if (actions.canRequestPayments && canRequestPayment(row)) items.push({ key: 'pay', label: 'Create payment request', onSelect: () => actions.onCreatePaymentRequest(row) })
  if (actions.canViewPayments) {
    items.push({ key: 'payments', label: `View payment requests (${row.payment.requestCount})`, onSelect: () => actions.onViewPayments(row) })
  }
  if (actions.canDecide && pending) {
    items.push(
      { key: 'approve', label: 'Approve & lock', onSelect: () => actions.onApprove(row) },
      { key: 'reject', label: 'Reject with reason…', tone: 'danger', onSelect: () => actions.onReject(row) }
    )
  }
  if (actions.canDecide && approved && row.isOpen) {
    items.push(row.unlocked ? { key: 'lock', label: 'Lock PO', onSelect: () => actions.onLock(row) } : { key: 'unlock', label: 'Unlock for editing', onSelect: () => actions.onUnlock(row) })
  }
  // Edit is hidden unless the user holds the PO edit permission
  if (actions.canEdit) {
    items.push({
      key: 'edit',
      label: editable ? 'Edit PO' : row.isOpen ? 'Edit PO · locked (approved)' : 'Edit PO · closed',
      disabled: !editable,
      disabledReason: editable ? undefined : editLockedReason,
      onSelect: () => actions.onOpen(row),
    })
  }
  if (!actions.canWrite) return items
  if (canMarkReadyToShip(row)) items.push({ key: 'ready-to-ship', label: 'Ready To Ship', onSelect: () => actions.onReadyToShip(row) })
  if (draft) {
    items.push({ key: 'submit', label: row.rejectionReason ? 'Resubmit for approval' : 'Submit for approval', onSelect: () => actions.onSubmit(row) })
  }
  if (actions.canWrite) items.push({ key: 'duplicate', label: 'Duplicate PO', onSelect: () => actions.onDuplicate(row) })
  // Drafts only; the server also refuses (and says why) while a packaging list, invoice or follow-up PO is attached
  if (draft) items.push({ key: 'delete', label: 'Delete PO', tone: 'danger', onSelect: () => actions.onDelete(row) })
  if (row.isOpen) items.push({ key: 'close', label: 'Close PO', tone: 'danger', onSelect: () => actions.onClose(row) })
  else {
    items.push({ key: 'reopen', label: 'Reopen PO', onSelect: () => actions.onReopen(row) })
    if (approved) items.push({ key: 'remaining', label: 'Create PO from remaining', onSelect: () => actions.onFromRemaining(row) })
  }
  return items
}

const PackedBar: React.FC<{ packed: number; units: number }> = ({ packed, units }) => {
  const share = units > 0 ? Math.min(100, Math.round((packed / units) * 100)) : 0
  return (
    <div className="mx-auto w-28">
      <p className="text-xs tabular-nums text-text-secondary">
        {packed.toLocaleString('en-CA')} / {units.toLocaleString('en-CA')}
      </p>
      <div className="mt-1 h-1.5 rounded-full bg-secondary-100" aria-hidden>
        <div className="h-1.5 rounded-full bg-primary-600" style={{ width: `${share}%` }} />
      </div>
    </div>
  )
}

interface PurchaseOrdersTableProps extends PoRowActions {
  rows: PurchaseOrderListItem[]
  isLoading: boolean
  isError: boolean
  filtered: boolean
}

export const PurchaseOrdersTable: React.FC<PurchaseOrdersTableProps> = ({ rows, isLoading, isError, filtered, ...actions }) => {
  const { isOpen: isExpanded, toggle } = useExpandedRows<number>()
  const poColumn = useColumnResize({ initial: 110, min: 90, max: 240, storageKey: 'po-list-po-column-width' })
  const supplierColumn = useColumnResize({ initial: 180, min: 120, max: 420, storageKey: 'po-list-supplier-column-width' })
  const poLeft = TOGGLE_WIDTH
  const supplierLeft = TOGGLE_WIDTH + poColumn.width
  return (
  <Table className="min-w-full" wrapperClassName="overflow-visible">
    <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
      <TableRow>
        <TableHead className={PINNED_HEAD} style={pinned(0, TOGGLE_WIDTH, true)} aria-label="Batches" />
        <TableHead className={cn(CELL, PINNED_HEAD)} style={pinned(poLeft, poColumn.width, true)}>
          PO #
          <ColumnResizeHandle resize={poColumn} column="PO #" />
        </TableHead>
        <TableHead className={cn(CELL, PINNED_HEAD, 'border-r border-r-border')} style={pinned(supplierLeft, supplierColumn.width, true)}>
          Supplier
          <ColumnResizeHandle resize={supplierColumn} column="Supplier" />
        </TableHead>
        <TableHead className={CELL}>Brand</TableHead>
        <TableHead className={CELL}>Dest. · Cur.</TableHead>
        <TableHead className={cn(CELL, 'min-w-[150px]')}>ERD</TableHead>
        <TableHead className={cn(CELL, 'min-w-[160px]')}>ARD</TableHead>
        <TableHead className={cn(CELL, 'min-w-[160px]')}>Production Date</TableHead>
        <TableHead className={cn(CELL, 'min-w-[130px]')}>Issuance Date</TableHead>
        <TableHead className={CELL}>SKUs</TableHead>
        <TableHead className={CELL}>Units</TableHead>
        <TableHead className={CELL}>Amount</TableHead>
        <TableHead className={CELL}>Packed</TableHead>
        <TableHead className={CELL}>PL</TableHead>
        <TableHead className={CELL}>Status</TableHead>
        <TableHead className={CELL}>Payment</TableHead>
        <TableHead className={CELL}>Payment requests</TableHead>
        <TableHead className={CELL}>Open / Close</TableHead>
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
              {isError ? 'Could not load purchase orders.' : filtered ? 'No purchase orders match these filters.' : 'No purchase orders yet.'}
            </div>
          </TableCell>
        </TableRow>
      ) : (
        rows.map((row) => (
          <React.Fragment key={row.id}>
          <TableRow className="group/row hover:bg-secondary-50">
            <TableCell className={cn(CELL, PINNED_CELL)} style={pinned(0, TOGGLE_WIDTH)}>
              {isApprovedPo(row) && <ExpandToggle expanded={isExpanded(row.id)} onToggle={() => toggle(row.id)} label={`batches of ${row.poNo}`} />}
            </TableCell>
            <TableCell className={cn(CELL, PINNED_CELL, 'font-semibold text-text-primary')} style={pinned(poLeft, poColumn.width)}>
              {row.poNo}
              {row.externalRef && <span className="mt-0.5 block text-xs font-normal text-text-muted">{row.externalRef}</span>}
              {row.rejectionReason && <span className="mt-0.5 block text-xs font-normal text-danger-600">Rejected</span>}
            </TableCell>
            <TableCell className={cn(CELL, PINNED_CELL, 'border-r border-r-border')} style={pinned(supplierLeft, supplierColumn.width)}>
              {row.supplier.name}
            </TableCell>
            <TableCell className={CELL}>
              <StatusBadge label={PLATFORM_META[row.platform].label} tone={row.platform === 'RETAIL' ? 'warning' : row.platform === 'CONSTRUCTION' ? 'neutral' : 'info'} />
            </TableCell>
            <TableCell className={cn(CELL, 'whitespace-nowrap')}>
              {DESTINATION_LABEL[row.destination]} · {row.currency}
            </TableCell>
            <TableCell className={CELL}>
              <EtdBadge etd={row.etd} alert={row.etdAlert} />
            </TableCell>
            <TableCell className={CELL}>
              <ArdCell row={row} canEdit={actions.canEdit} />
            </TableCell>
            <TableCell className={CELL}>
              <ProductionDateCell row={row} canEdit={actions.canEdit} />
            </TableCell>
            <TableCell className={cn(CELL, 'whitespace-nowrap')}>{row.issuanceDate ? formatCalendarDay(row.issuanceDate) : '—'}</TableCell>
            <TableCell className={cn(CELL, 'tabular-nums')}>{row.skuCount}</TableCell>
            <TableCell className={cn(CELL, 'tabular-nums')}>{row.units.toLocaleString('en-CA')}</TableCell>
            <TableCell className={cn(CELL, 'whitespace-nowrap tabular-nums')}>{formatCurrency(row.totalAmount, row.currency)}</TableCell>
            <TableCell className={CELL}>
              <PackedBar packed={row.packed} units={row.units} />
            </TableCell>
            <TableCell className={cn(CELL, 'tabular-nums')}>
              {row.packagingListCount > 0 ? (
                <button type="button" onClick={() => actions.onViewPackagingLists(row)} className="font-medium text-primary-600 underline-offset-2 hover:underline">
                  {row.packagingListCount}
                </button>
              ) : (
                0
              )}
            </TableCell>
            <TableCell className={CELL}>
              <PoStatusBadge status={row.status} />
            </TableCell>
            <TableCell className={CELL}>
              <PaymentBadge payment={row.payment} withPercent />
            </TableCell>
            <TableCell className={cn(CELL, 'tabular-nums')}>
              {actions.canViewPayments && row.payment.requestCount > 0 ? (
                <button type="button" onClick={() => actions.onViewPayments(row)} className="font-medium text-primary-600 underline-offset-2 hover:underline">
                  {row.payment.requestCount}
                </button>
              ) : (
                row.payment.requestCount
              )}
            </TableCell>
            <TableCell className={CELL}>
              <OpenBadge isOpen={row.isOpen} />
            </TableCell>
            <TableCell className={CELL}>
              <RowActionsMenu label={row.poNo} items={actionsFor(row, actions)} />
            </TableCell>
          </TableRow>
          {isExpanded(row.id) && (
            <TableRow className="bg-secondary-50/60">
              <TableCell />
              <TableCell colSpan={COLUMNS - 1} className="py-3">
                <PoBatchesPanel purchaseOrderId={row.id} withAdd showProductionDate />
              </TableCell>
            </TableRow>
          )}
          </React.Fragment>
        ))
      )}
    </TableBody>
  </Table>
  )
}
