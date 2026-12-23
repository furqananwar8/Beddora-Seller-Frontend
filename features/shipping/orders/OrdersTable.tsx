'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { SelectionCheckbox } from '@/components/selection-checkbox/SelectionCheckbox'
import { RowActionsMenu, type RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { OrderScanCell } from './OrderScanCell'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import { cn } from '@/utils/cn'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { Tooltip } from '@/design-system/tooltips'
import { ChannelBadge } from '../shared/ChannelBadge'
import { SkuHistoryButton } from '../shared/SkuHistoryButton'
import { canBulkBook, isSelectable, orderKey, saveBulkOrders, unitsLeft } from './bulk/bulkSelection'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import { ColumnResizeHandle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { MappingSnapshotDialog } from './MappingSnapshotDialog'
import { orderAttr, useSkuChange } from './sku-change/useSkuChange'
import { useAppAbility } from '@/hooks/useAppAbility'
import { CarrierPageLink, TrackingNumber } from '../shared/TrackingNumber'
import { BOOKED_BY_META, bookedByOf, bookingHref, BULK_BOOK_HREF, draftHref, FULFILLMENT_META, money, orderDateTime, shortDateTime, skuQty, STATUS_LABEL, STATUS_TONE } from '../shippingMeta'
import type { OrderListItem as ChannelOrderListItem, ParcelStatus, SkuQuantity } from '../types'

interface OrdersTableProps {
  rows: ChannelOrderListItem[]
  isLoading: boolean
  isError: boolean
  filtered: boolean
  canWrite: boolean
  /** The booking id whose channel sync is being retried. */
  retrying: number | null
  onRetrySync: (bookingId: number) => void
  /** Opens the order's drawer (Get details in the row's actions). */
  onOpen: (row: ChannelOrderListItem) => void
  /** Opens the print dialog for a booking's label. */
  onPrintLabel: (bookingId: number) => void
  /** Opens Order History: every booking attempt on the order. */
  onHistory: (row: ChannelOrderListItem) => void
  /** Opens the label picker (an order with several labels). */
  onPickLabel: (row: ChannelOrderListItem) => void
  /** Asks to delete the saved draft behind a DRAFT row. */
  onDeleteDraft: (row: ChannelOrderListItem) => void
  /** Builds and downloads the order's tax invoice. */
  onDownloadInvoice: (row: ChannelOrderListItem) => void
  /** Opens the Scan items dialog (In or Out) for the order; omitted when the user can't scan. */
  onScanItems?: (row: ChannelOrderListItem) => void
  /** Who has this order open for scanning (null when free); the Scan items action then reads "Locked by …" and is disabled. */
  scanLockedBy?: (row: ChannelOrderListItem) => string | null
  /** An invoice is being built (one at a time). */
  invoiceBusy: boolean
  /** Ticking rows for the bulk actions; omitted when the user can't act on several orders. */
  selection?: { keys: Set<string>; onToggle: (row: ChannelOrderListItem) => void; onTogglePage: (on: boolean) => void }
}

const HEAD = 'px-4 py-3 text-center align-middle text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-4 py-3 text-center align-middle text-sm'

/** Widths (px) of the three frozen columns: [checkbox, origin, channel] with a selection, [origin, channel, market] without. */
const FROZEN_WIDTHS = { selectable: [48, 104, 88], plain: [104, 88, 72] } as const
const MUTED = <span className="text-text-muted">—</span>

const SKU_LINK = 'block break-words font-mono text-xs hover:text-primary-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'
const INLINE_MORE_MAX = 2

const warehouseHref = (sku: string) => `/dashboard/inventory/warehouse-inventory?${new URLSearchParams({ search: sku })}`

/** The mapped internal SKUs as one "N SKUs · view" link: the modal lists them all, so a long mapping never makes the row taller. */
const MappedSkus: React.FC<{ line: ChannelOrderListItem['lines'][number] }> = ({ line }) => {
  const [listOpen, setListOpen] = React.useState(false)
  const skus = line.mappedSkus ?? []
  return (
    <>
      <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => setListOpen(true)}>
        {`${skus.length} ${skus.length === 1 ? 'SKU' : 'SKUs'} · view`}
      </button>
      <MappingSnapshotDialog isOpen={listOpen} onClose={() => setListOpen(false)} line={line} />
    </>
  )
}

/** One channel SKU (opens Channel Inventory) and, below it, its internal SKUs (open Warehouse Inventory). Once scanning is closed: what was scanned out, and the mapping it was scanned out of as it was then. */
/** A shipment booked by hand with no platform (or a draft) has only internal SKUs: no channel listing to link to, no mapping to show. One booked for a platform is treated like that platform's order. */
const isPlainManual = (row: ChannelOrderListItem) => row.origin === 'MANUAL' && (row.channel === 'manual' || row.bookingId === null)

const LineSkus: React.FC<{ line: ChannelOrderListItem['lines'][number]; channel: string; manual: boolean; tag?: React.ReactNode }> = ({ line, channel, manual, tag }) => {
  const mapped = line.mappedSkus ?? []
  const scanned = line.scannedSkus ?? []
  const channelHref = `/dashboard/inventory/channel-inventory?${new URLSearchParams({ ...(['amazon', 'walmart', 'temu', 'tiktok'].includes(channel) ? { channel } : {}), search: line.sku })}`
  return (
    <span className="block">
      {manual ? (
        <span className="block break-words font-mono text-xs">{line.sku}</span>
      ) : (
        <a href={channelHref} target="_blank" rel="noopener noreferrer" className={SKU_LINK}>
          {line.sku}
        </a>
      )}
      <SkuHistoryButton sku={line.sku} history={line.skuHistory} />
      {tag}
      {!manual && scanned.length > 0 && (
        <>
          {scanned.map((item) => (
            <a key={item.sku} href={warehouseHref(item.sku)} target="_blank" rel="noopener noreferrer" className={cn(SKU_LINK, 'text-success-700')}>
              {skuQty(item)}
            </a>
          ))}
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-success-700">Scanned out</span>
        </>
      )}
    </span>
  )
}

/** The mapping of a line (for a scanned one, as it was when scanning closed), in its own column. */
const LineMapping: React.FC<{ line: ChannelOrderListItem['lines'][number] }> = ({ line }) => {
  const mapped = line.mappedSkus ?? []
  return mapped.length ? <MappedSkus line={line} /> : <span className="block text-[11px] italic text-text-muted">No mapped SKU</span>
}

/** Each mapping sits at the top of a block as tall as its line in the SKU column (an invisible copy of that line sizes it), so the two columns line up. */
const SkuMappings: React.FC<{ lines: ChannelOrderListItem['lines']; channel: string; manual: boolean; tagFor?: (line: ChannelOrderListItem['lines'][number]) => React.ReactNode }> = ({ lines, channel, manual, tagFor }) =>
  lines.length && !manual ? (
    <span className="mx-auto block space-y-2">
      {lines.map((line) => (
        <span key={line.lineNumber} className="relative block">
          <span aria-hidden inert className="invisible block w-[12rem] max-w-none pointer-events-none">
            <LineSkus line={line} channel={channel} manual={false} tag={tagFor?.(line)} />
          </span>
          <span className="absolute inset-x-0 top-0 block">
            <LineMapping line={line} />
          </span>
        </span>
      ))}
    </span>
  ) : (
    MUTED
  )

const Skus: React.FC<{ lines: ChannelOrderListItem['lines']; channel: string; manual: boolean; tagFor?: (line: ChannelOrderListItem['lines'][number]) => React.ReactNode }> = ({ lines, channel, manual, tagFor }) =>
  lines.length ? (
    <span className="mx-auto block min-w-[12rem] max-w-[16rem] space-y-2">
      {lines.map((line) => <LineSkus key={line.lineNumber} line={line} channel={channel} manual={manual} tag={tagFor?.(line)} />)}
    </span>
  ) : (
    MUTED
  )

/** What the order's tracking columns show: our booking's, else the channel's first package. */
interface TrackingView {
  status: { label: string; tone: StatusTone; detail: string | null } | null
  carrier: string | null
  number: string | null
  url: string | null
  /** More packages than the one shown. */
  more: number
}

/** The parcel status behind a carrier status label ("Exception - Customs Hold" → EXCEPTION). */
const carrierStatusCode = (label: string) => (Object.keys(STATUS_LABEL) as ParcelStatus[]).find((code) => STATUS_LABEL[code] === label.split(' - ')[0]) ?? 'IN_TRANSIT'

function trackingOf(row: ChannelOrderListItem): TrackingView | null {
  const { booking } = row
  if (booking) {
    // the newest stored scan, else the booking's status before the first scan
    const event = booking.latestEvent
    return {
      status: {
        label: event?.statusLabel ?? booking.statusLabel,
        tone: STATUS_TONE[event?.status ?? booking.status],
        detail: event ? [event.description, event.location, shortDateTime(event.occurredAt)].filter(Boolean).join(' · ') : null,
      },
      carrier: `${booking.carrier} · ${booking.serviceName}`,
      number: booking.trackingNumber,
      url: booking.trackingUrl,
      more: 0,
    }
  }
  const shipped = row.tracking[0]
  if (!shipped) return row.carrier ? { status: null, carrier: row.carrier, number: null, url: null, more: 0 } : null
  return {
    // the channel's own package status ("SHIPPED") only says the seller confirmed shipment, not where the parcel is:
    // the carrier's status comes from the server's tracking poll, the scans are read in the drawer
    status: shipped.carrierStatus ? { label: shipped.carrierStatus, tone: STATUS_TONE[carrierStatusCode(shipped.carrierStatus)], detail: null } : null,
    carrier: shipped.service || shipped.carrier,
    number: shipped.trackingNumber,
    url: shipped.trackingUrl,
    more: row.tracking.length - 1,
  }
}

/** The Status column: how much of the order we shipped (click opens its history), or that the platform did. Fulfillment is separate. */
const ShipStatusCell: React.FC<{ row: ChannelOrderListItem; onHistory: (row: ChannelOrderListItem) => void }> = ({ row, onHistory }) => {
  const status = row.shipStatus
  if (!status?.label) return MUTED
  const tone: StatusTone = status.code === 'SHIPPED' ? 'success' : status.code === 'PARTIAL' ? 'warning' : 'neutral'
  return (
    <button type="button" onClick={() => onHistory(row)} title="Order History" className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
      <StatusBadge label={status.label} tone={tone} />
    </button>
  )
}

/** Channel orders: book the seller-fulfilled ones, follow the ones shipped on the channel. */
export const OrdersTable: React.FC<OrdersTableProps> = ({ rows, isLoading, isError, filtered, canWrite, retrying, onRetrySync, onOpen, onPrintLabel, onHistory, onPickLabel, onDeleteDraft, onDownloadInvoice, onScanItems, scanLockedBy, invoiceBusy, selection }) => {
  const router = useRouter()
  const skuChange = useSkuChange(rows, useAppAbility().can('write', 'shipping:orders.sku-change-request'))
  // The same frozen block (one drag handle, width remembered) as the Purchase Orders table
  const { frozen, resize: frozenBlock } = useFrozenColumns(selection ? FROZEN_WIDTHS.selectable : FROZEN_WIDTHS.plain, 'orders-frozen-width', selection ? 1 : 0)
  const pageSelectable = rows.filter(isSelectable)
  if (isLoading)
    return (
      <div className="flex justify-center p-12">
        <Spinner />
      </div>
    )
  if (isError) return <p className="p-8 text-center text-sm text-danger-600">Could not load the orders.</p>
  if (rows.length === 0) return <p className="p-8 text-center text-sm text-text-muted">{filtered ? 'No order matches these filters.' : 'No orders yet.'}</p>

  const scanItemOf = (row: ChannelOrderListItem): RowActionItem | null => {
    if (!onScanItems) return null
    const lockedBy = scanLockedBy?.(row) ?? null
    return {
      key: 'scan',
      label: lockedBy ? `Locked by ${lockedBy}` : 'Scan items',
      onSelect: () => onScanItems(row),
      ...(lockedBy ? { disabled: true, disabledReason: 'Available once they end the session' } : {}),
    }
  }

  /** What can be done with the order, by its state; Get details is always there. */
  const actionsOf = (row: ChannelOrderListItem): RowActionItem[] => {
    // a shipment created by hand has no channel order: its details are the booking, and there is nothing to book or invoice
    if (row.origin === 'MANUAL') {
      // saved unfinished: nothing is booked, so it can only be finished or thrown away
      if (row.fulfillment === 'DRAFT') {
        const draftId = row.draftId
        if (!canWrite || draftId === null) return []
        return [
          { key: 'resume', label: 'Resume', onSelect: () => router.push(draftHref(draftId)) },
          { key: 'delete', label: 'Delete draft', tone: 'danger', onSelect: () => onDeleteDraft(row) },
        ]
      }
      const manual: RowActionItem[] = [{ key: 'booking', label: 'View booking', onSelect: () => row.bookingId !== null && router.push(bookingHref(row.bookingId)) }]
      manual.push({ key: 'label', label: 'Get label', onSelect: () => row.booking && onPrintLabel(row.booking.id), disabled: !row.booking, disabledReason: 'No label for this shipment' })
      const scanItem = scanItemOf(row)
      if (scanItem) manual.push(scanItem)
      return manual
    }
    const items: RowActionItem[] = [{ key: 'details', label: 'Get details', onSelect: () => onOpen(row) }]
    if (canBulkBook(row) && canWrite) {
      const left = unitsLeft(row)
      // the bulk booking screen with this one order, as if it alone were ticked
      const toBook = () => {
        saveBulkOrders([{ channel: row.channel, market: row.market, orderId: row.orderId }])
        router.push(BULK_BOOK_HREF)
      }
      items.push({ key: 'rates', label: row.unitsBooked > 0 ? `Book remaining quantity (${left})` : 'Get rates', onSelect: toBook })
    }
    if (row.unitsBooked > 0 || row.booking) items.push({ key: 'history', label: 'Order History', onSelect: () => onHistory(row) })
    items.push({ key: 'invoice', label: 'Download invoice', onSelect: () => onDownloadInvoice(row), disabled: invoiceBusy, disabledReason: 'An invoice is being prepared' })
    // labels exist for parcels booked here; one shipped on the channel prints from the channel's portal
    const labelFor = row.booking?.id ?? null
    items.push({
      key: 'label',
      label: 'Get label',
      onSelect: () => (row.liveBookingCount > 1 ? onPickLabel(row) : labelFor !== null && onPrintLabel(labelFor)),
      disabled: labelFor === null,
      disabledReason: row.fulfillment === 'SHIPPED_ON_CHANNEL' ? `Printed from ${row.channelLabel}: it was shipped there` : 'Book a parcel first',
    })
    if (row.fulfillment === 'BOOKED' && row.bookingId !== null) {
      const bookingId = row.bookingId
      items.push({ key: 'booking', label: 'View booking', onSelect: () => router.push(bookingHref(bookingId)) })
      if (row.booking?.channelSync === 'FAILED' && canWrite) {
        const id = row.booking.id
        items.push({ key: 'retry', label: 'Retry mark shipped', onSelect: () => onRetrySync(id), disabled: retrying === id, disabledReason: 'Retrying…' })
      }
    }
    const scanItem = scanItemOf(row)
    if (scanItem) items.push(scanItem)
    items.push(...skuChange.itemsFor(row))
    return items
  }

  return (
    <>
    <table className="w-full">
      <thead className="sticky top-0 z-10 bg-surface">
        <tr className="border-b border-border">
          {selection && (
            <th {...frozen.head(0)} className={cn(HEAD, frozen.head(0).className)}>
              <SelectionCheckbox
                label="Select all orders on this page"
                checked={pageSelectable.length > 0 && pageSelectable.every((row) => selection.keys.has(orderKey(row)))}
                indeterminate={pageSelectable.some((row) => selection.keys.has(orderKey(row))) && !pageSelectable.every((row) => selection.keys.has(orderKey(row)))}
                onChange={() => selection.onTogglePage(!pageSelectable.every((row) => selection.keys.has(orderKey(row))))}
              />
            </th>
          )}
          <th {...frozen.head(selection ? 1 : 0)} className={cn(HEAD, frozen.head(selection ? 1 : 0).className)}>
            Origin
          </th>
          <th {...frozen.head(selection ? 2 : 1)} className={cn(HEAD, frozen.head(selection ? 2 : 1).className)}>
            Channel
            {selection && <ColumnResizeHandle resize={frozenBlock} column="frozen columns" prominent />}
          </th>
          <th {...(selection ? {} : frozen.head(2))} className={cn(HEAD, !selection && frozen.head(2).className)}>
            Market
            {!selection && <ColumnResizeHandle resize={frozenBlock} column="frozen columns" prominent />}
          </th>
          <th className={HEAD}>Order</th>
          <th className={HEAD}>Order date</th>
          <th className={HEAD}>SKU</th>
          <th className={HEAD}>SKU mapping</th>
          <th className={HEAD}>Qty</th>
          <th className={HEAD}>Fulfillment</th>
          <th className={HEAD}>Booked by</th>
          <th className={HEAD}>Status</th>
          <th className={HEAD}>Scan status</th>
          <th className={HEAD}>Tracking status</th>
          <th className={HEAD}>Carrier</th>
          <th className={HEAD}>Tracking #</th>
          <th className={HEAD}>Carrier page</th>
          <th className={HEAD}>Net total</th>
          <th className={HEAD}>Tax</th>
          <th className={HEAD}>Total</th>
          <th className={HEAD}>Action</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const tracking = trackingOf(row)
          return (
            <tr key={`${row.channel}:${row.market}:${row.orderId}`} data-order={orderAttr(row)} className={cn('group/row border-b border-border last:border-0 hover:bg-secondary-50', skuChange.highlighted === orderAttr(row) && 'bg-warning-50 ring-2 ring-inset ring-warning-400')}>
              {selection && (
                <td {...frozen.cell(0)} className={cn(CELL, frozen.cell(0).className)}>
                  {isSelectable(row) ? (
                    <SelectionCheckbox label={`Select order ${row.orderId}`} checked={selection.keys.has(orderKey(row))} onChange={() => selection.onToggle(row)} />
                  ) : (
                    <input type="checkbox" disabled aria-label={`Order ${row.orderId} can't be selected`} title="Nothing to book, print or track yet" className="h-4 w-4 cursor-not-allowed rounded border-gray-300 opacity-40" />
                  )}
                </td>
              )}
              <td {...frozen.cell(selection ? 1 : 0)} className={cn(CELL, frozen.cell(selection ? 1 : 0).className)}>
                <StatusBadge label={row.origin === 'MANUAL' ? 'Manual' : 'Channel'} tone={row.origin === 'MANUAL' ? 'warning' : 'info'} />
              </td>
              <td {...frozen.cell(selection ? 2 : 1)} className={cn(CELL, frozen.cell(selection ? 2 : 1).className)}>
                <span className="flex justify-center" title={row.channelLabel}>
                  <ChannelBadge channel={row.channel} />
                </span>
              </td>
              <td {...(selection ? {} : frozen.cell(2))} className={cn(CELL, !selection && frozen.cell(2).className)}>
                <span className="inline-flex" title={row.marketLabel}>
                  {row.marketCountry ? <MarketplaceFlag marketplace={row.marketCountry} /> : <span className="text-xs text-text-muted">{row.marketLabel}</span>}
                </span>
              </td>
              <td className={CELL}>
                <span className="flex items-center justify-center gap-1 whitespace-nowrap font-semibold text-text-primary">
                  {row.orderId}
                  <CopyButton value={row.orderId} label="order number" />
                </span>
                {row.customerOrderId && (
                  <span className="flex items-center justify-center gap-1 text-xs text-text-muted">
                    {row.customerOrderId}
                    <CopyButton value={row.customerOrderId} label="customer order number" />
                  </span>
                )}
              </td>
              <td className={`${CELL} whitespace-nowrap`}>{orderDateTime(row)}</td>
              <td className={CELL}>
                <Skus lines={row.lines} channel={row.channel} manual={isPlainManual(row)} tagFor={(line) => skuChange.tagFor(row, line)} />
              </td>
              <td className={CELL}>
                <SkuMappings lines={row.lines} channel={row.channel} manual={isPlainManual(row)} tagFor={(line) => skuChange.tagFor(row, line)} />
              </td>
              {/* every SKU's units, as the SKU column shows only the first */}
              <td className={`${CELL} tabular-nums`}>{row.lines.reduce((sum, line) => sum + line.quantity, 0)}</td>
              <td className={CELL}>
                <StatusBadge label={FULFILLMENT_META[row.fulfillment].label} tone={FULFILLMENT_META[row.fulfillment].tone} />
                {row.booking?.channelSync === 'FAILED' && (
                  <Tooltip content={row.booking.channelSyncMessage ?? 'The channel refused the shipment update'} multiline>
                    <StatusBadge label="Not marked shipped" tone="warning" className="mt-1" />
                  </Tooltip>
                )}
              </td>
              <td className={CELL}>
                {(() => {
                  const bookedBy = bookedByOf(row)
                  return bookedBy ? <StatusBadge label={BOOKED_BY_META[bookedBy].label} tone={BOOKED_BY_META[bookedBy].tone} /> : MUTED
                })()}
              </td>
              <td className={CELL}>
                <ShipStatusCell row={row} onHistory={onHistory} />
              </td>
              <td className={CELL}>
                <OrderScanCell scan={'scan' in row ? row.scan : undefined} />
              </td>
              <td className={CELL}>
                {tracking?.status ? (
                  <span title={tracking.status.detail ?? undefined}>
                    <StatusBadge label={tracking.status.label} tone={tracking.status.tone} className="max-w-[16rem] whitespace-normal rounded-xl text-left" />
                  </span>
                ) : (
                  MUTED
                )}
              </td>
              <td className={CELL}>{tracking?.carrier ? <span className="mx-auto block max-w-[12rem] truncate text-xs">{tracking.carrier}</span> : MUTED}</td>
              <td className={CELL}>
                {tracking?.number ? (
                  <span className="inline-flex items-center whitespace-nowrap text-xs">
                    <TrackingNumber value={tracking.number} nowrap />
                    {tracking.more > 0 && <span className="text-text-muted"> …</span>}
                  </span>
                ) : (
                  MUTED
                )}
              </td>
              <td className={CELL}>{tracking?.url ? <CarrierPageLink url={tracking.url} /> : MUTED}</td>
              {/* what the order is before tax: items, shipping and discounts */}
              {/* a shipment created by hand has no order behind it, so no amounts */}
              <td className={`${CELL} whitespace-nowrap tabular-nums`}>{row.origin === 'MANUAL' ? MUTED : money(row.amounts.items + row.amounts.shipping + row.amounts.discount, row.currency)}</td>
              <td className={`${CELL} whitespace-nowrap tabular-nums`}>{row.origin === 'MANUAL' || row.amounts.tax === null ? MUTED : money(row.amounts.tax, row.currency)}</td>
              <td className={`${CELL} whitespace-nowrap tabular-nums`}>{row.origin === 'MANUAL' ? MUTED : money(row.total, row.currency)}</td>
              <td className={CELL} data-action-cell>
                <div className="flex justify-center">
                  <RowActionsMenu label={row.orderId} items={actionsOf(row)} />
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
      {skuChange.dialogs}
    </>
  )
}
