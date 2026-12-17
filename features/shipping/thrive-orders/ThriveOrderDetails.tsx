'use client'

import React from 'react'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { useGetThreePlOrderQuery } from '@/services/api/threepl.api'

const date = (value?: string | null) => (value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : null)

const Section: React.FC<{ title: string; rows: Array<[string, React.ReactNode]> }> = ({ title, rows }) => {
  const shown = rows.filter(([, value]) => value !== null && value !== undefined && value !== '')
  if (shown.length === 0) return null
  return (
    <section>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</h3>
      <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1 text-sm">
        {shown.map(([label, value]) => (
          <React.Fragment key={label}>
            <dt className="text-text-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  )
}

const addressOf = (contact?: Record<string, any>) => [contact?.address1, contact?.address2, [contact?.city, contact?.state, contact?.zip].filter(Boolean).join(' '), contact?.country].filter(Boolean).join(', ')

/** Everything the 3PL told us about one shipped order, read from the stored document. */
export const ThriveOrderDetails: React.FC<{ orderId: number | null; onClose: () => void }> = ({ orderId, onClose }) => {
  const { data: order, isFetching, isError } = useGetThreePlOrderQuery(orderId ?? 0, { skip: orderId === null })
  const doc = order?.details ?? {}
  const readOnly = doc.readOnly ?? {}
  const shipTo = doc.shipTo ?? {}
  const soldTo = doc.soldTo ?? {}
  const billTo = doc.billTo ?? {}
  const routing = doc.routingInfo ?? {}
  const packages: any[] = readOnly.packages ?? []
  const saved: Array<{ name: string; value: string }> = doc.savedElements ?? []
  const lines: any[] = Object.values(doc._embedded ?? {}).flat() as any[]

  return (
    <Modal isOpen={orderId !== null} onClose={onClose} title={`Thrive order ${orderId ?? ''}`} size="xl" closeOnEscape closeOnBackdropClick>
      {isFetching && <div className="flex justify-center py-8"><Spinner /></div>}
      {isError && <p className="py-6 text-center text-sm text-danger-600">Could not load the order.</p>}
      {order && !isFetching && (
        <div className="max-h-[70vh] space-y-5 overflow-y-auto">
          <Section title="Order" rows={[['Reference', order.referenceNum], ['PO number', order.poNum], ['External id', order.externalId], ['Channel', order.channel?.label], ['Imported through', order.importChannelName], ['Description', order.description], ['Placed at the 3PL', date(order.placedAt)], ['Shipped', date(order.processDate)], ['Earliest ship date', date(doc.earliestShipDate)], ['Ship by', date(doc.shipCancelDate)], ['Notes', order.notes], ['Shipping notes', order.shippingNotes], ['Total weight', order.totalWeight]]} />
          <Section title="Shipping" rows={[['Carrier', order.carrier], ['Service', order.carrierService], ['Tracking', order.trackingNumber], ['SCAC', routing.scacCode], ['Account', routing.account]]} />
          <Section title="Ship to" rows={[['Name', shipTo.name], ['Company', shipTo.companyName], ['Address', addressOf(shipTo)], ['Phone', shipTo.phoneNumber], ['Email', shipTo.emailAddress]]} />
          <Section title="Sold to" rows={[['Name', soldTo.name], ['Address', addressOf(soldTo)]]} />
          <Section title="Bill to" rows={[['Name', billTo.name], ['Address', addressOf(billTo)]]} />
          <Section title="Customer charges" rows={[['Shipping and handling', doc.fulfillInvInfo?.fulfillInvShippingAndHandling], ['Tax', doc.fulfillInvInfo?.fulfillInvTax], ['Discount', doc.fulfillInvInfo?.fulfillInvDiscountAmount], ['Discount code', doc.fulfillInvInfo?.fulfillInvDiscountCode], ['Gift message', doc.fulfillInvInfo?.fulfillInvGiftMessage]]} />
          {lines.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">Lines</h3>
              <ul className="space-y-1 text-sm">
                {lines.map((line, index) => (
                  <li key={line.readOnly?.orderItemId ?? index}>
                    <span className="font-mono text-xs">{line.itemIdentifier?.sku}</span> × {line.qty}
                    {line.fulfillInvSalePrice != null && <span className="text-text-muted"> · price {line.fulfillInvSalePrice}</span>}
                    {line.weightMetric != null && <span className="text-text-muted"> · {line.weightMetric} kg</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {packages.length > 0 && (
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">Packages</h3>
              <ul className="space-y-1 text-sm">
                {packages.map((pack, index) => (
                  <li key={pack.packageId ?? index}>
                    {pack.trackingNumber ?? 'no tracking'} <span className="text-text-muted">· {[pack.length, pack.width, pack.height].filter((v) => v != null).join(' × ')} · {pack.weight ?? '–'} weight</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Section title="Custom fields" rows={saved.map((element) => [element.name, element.value])} />
        </div>
      )}
    </Modal>
  )
}
