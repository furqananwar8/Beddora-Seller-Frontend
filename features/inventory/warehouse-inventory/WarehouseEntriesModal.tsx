'use client'

import React from 'react'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { CONTAINER_ROUTES } from '@/features/procurement/containers/routes'
import { orderSearchHref } from '@/features/shipping/shippingMeta'
import { useGetWarehouseEntriesQuery, type WarehouseEntry, type WarehouseEntryKind } from '@/services/api/warehouseInventory.api'

interface WarehouseEntriesModalProps {
  /** The SKU and which count was clicked; null keeps the modal closed. */
  target: { product: { id: number; sku: string; name: string }; kind: WarehouseEntryKind } | null
  onClose: () => void
  /** Shows the other history (a damaged return is listed in both). */
  onSwitch?: (kind: WarehouseEntryKind) => void
}

/** Where each kind of record opens: the container, the shipment in the Shipments list, the order in Shipping Orders. */
const recordHref = (record: NonNullable<WarehouseEntry['record']>) =>
  record.type === 'container' ? CONTAINER_ROUTES.detail(record.id) : record.type === 'order' ? orderSearchHref(record.id) : `/dashboard/inventory/shipments?search=${encodeURIComponent(`SHP-${record.id.padStart(4, '0')}`)}`

const KIND_LABEL: Record<WarehouseEntryKind, string> = { units: 'Units', return: 'Returns', damaged: 'Damaged', 'platform-ca': 'Platform Canada', 'platform-us': 'Platform USA', 'in-transit': 'Intransit', total: 'Total available', pipeline: 'Total' }
const KIND_SUMMARY: Record<WarehouseEntryKind, string> = {
  units: 'net in our warehouse',
  return: 'added as returns',
  damaged: 'added as damaged',
  'platform-ca': 'at Amazon and Walmart Canada now (what the channels report, plus receipts they have not shown yet). Amazon daily movements of the last 90 days follow',
  'platform-us': 'at Amazon and Walmart USA now (what the channels report, plus receipts they have not shown yet). Amazon daily movements of the last 90 days follow',
  'in-transit': 'on their way: containers sailing to us and shipments Amazon or Walmart has not confirmed yet',
  total: 'available in total',
  pipeline: 'in total, available plus on their way',
}
const KIND_EMPTY: Record<WarehouseEntryKind, string> = {
  units: 'No units have moved in or out of the warehouse for this SKU.',
  return: 'Nothing was scanned in as a return for this SKU.',
  damaged: 'Nothing was scanned in as damaged for this SKU.',
  'platform-ca': 'Amazon and Walmart Canada have reported no stock for this SKU.',
  'platform-us': 'Amazon and Walmart USA have reported no stock for this SKU.',
  'in-transit': 'Nothing is on its way for this SKU.',
  total: 'No units are available for this SKU.',
  pipeline: 'No units are available or on their way for this SKU.',
}

const WHEN = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/** Every time damaged units (or returns) were added for a SKU: when, how many, the screen (flow), record, direction and the scan session (opens its details in a new tab). */
export const WarehouseEntriesModal: React.FC<WarehouseEntriesModalProps> = ({ target, onClose, onSwitch }) => {
  const { data = [], isLoading, isError } = useGetWarehouseEntriesQuery({ productId: target?.product.id ?? 0, kind: target?.kind ?? 'damaged' }, { skip: !target })
  const kind = target?.kind ?? 'damaged'
  const label = KIND_LABEL[kind]
  // A platform count is what Amazon holds now (its current FBA stock) plus receipts it has not shown yet; the ledger days below are movements, not part of the sum
  const platform = kind === 'platform-ca' || kind === 'platform-us'
  const units = data.filter((entry) => !platform || !entry.screen.includes('(FBA ledger)')).reduce((sum, entry) => sum + entry.units, 0)
  const signed = kind === 'units' || kind === 'platform-ca' || kind === 'platform-us'

  return (
    <Modal isOpen={target !== null} onClose={onClose} title={target ? `${label} · ${target.product.sku}` : label} size="2xl">
      {target && (
        <p className="mb-3 text-sm text-text-muted">
          {target.product.name} · {units.toLocaleString('en-CA')} {units === 1 ? 'unit' : 'units'} {KIND_SUMMARY[kind]}
          {(kind === 'total' || kind === 'pipeline') ? '. Click a line to see what makes it up.' : ', newest first.'}
        </p>
      )}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the entries.</p>
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-text-muted">{KIND_EMPTY[kind]}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="min-w-full text-sm">
            <thead className="bg-secondary-50 text-xs uppercase tracking-wide text-text-muted">
              <tr>
                {['Date', 'Units', 'Screen', 'Record', 'Direction', 'Session', 'Linked', 'By'].map((heading) => (
                  <th key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((entry) => (
                <tr key={entry.id} className="border-t border-border text-center">
                  <td className="whitespace-nowrap px-3 py-2">{WHEN(entry.at)}</td>
                  <td className={`px-3 py-2 font-semibold tabular-nums ${entry.units < 0 ? 'text-danger-600' : ''}`}>
                    {signed && entry.units > 0 ? '+' : ''}
                    {entry.units.toLocaleString('en-CA')}
                  </td>
                  <td className="min-w-[10rem] whitespace-normal break-words px-3 py-2">
                    {entry.opens ? (
                      <button type="button" onClick={() => onSwitch?.(entry.opens!)} title="Show the entries behind this count" className="font-semibold text-primary-600 hover:underline">
                        {entry.screen}
                      </button>
                    ) : (
                      entry.screen
                    )}
                    {entry.note && !['units', 'damaged', 'return'].includes(kind) && <span className="block text-xs text-text-muted">{entry.note}</span>}
                  </td>
                  <td className="min-w-[9rem] max-w-none overflow-visible text-clip whitespace-normal break-all px-3 py-2 font-mono text-xs [&_a]:whitespace-normal [&_a]:break-all">
                    {entry.ref && entry.record ? (
                      <NewTabLink href={recordHref(entry.record)} title={`Open this ${entry.record.type} in a new tab`}>
                        {entry.ref}
                      </NewTabLink>
                    ) : (
                      entry.ref ?? '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{entry.direction === 'IN' ? 'Inventory In' : entry.direction === 'OUT' ? 'Inventory Out' : '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {entry.sessionId !== null && entry.session ? (
                      <NewTabLink href={`/dashboard/barcode/session/${entry.sessionId}`} title="Open this scan session in a new tab" className="font-mono text-xs font-semibold">
                        {entry.session}
                      </NewTabLink>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {entry.linked ? (
                      <button
                        type="button"
                        onClick={() => onSwitch?.(entry.linked === 'return' ? 'return' : 'damaged')}
                        title={entry.linked === 'return' ? 'This damaged unit came back as a return. Show the return entry' : 'This return came back damaged. Show its damaged entry'}
                        className="rounded-full bg-warning-100 px-2 py-0.5 text-xs font-semibold text-warning-700 hover:underline"
                      >
                        {entry.linked === 'return' ? 'From return' : 'Also damaged'}
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{entry.by ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
