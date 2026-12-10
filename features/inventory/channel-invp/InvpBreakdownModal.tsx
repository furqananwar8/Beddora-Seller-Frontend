'use client'

import React from 'react'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { useGetChannelInvpBreakdownQuery, type BreakdownEntry, type BreakdownSection, type InvpChannelFilter, type InvpMarketplace } from '@/services/api/channelInvp.api'

const units = (value: number) => value.toLocaleString()

const EntryList: React.FC<{ entries: BreakdownEntry[]; empty: string }> = ({ entries, empty }) =>
  entries.length === 0 ? (
    <p className="text-xs text-text-muted">{empty}</p>
  ) : (
    <ul className="divide-y divide-border text-xs">
      {entries.map((entry, index) => (
        <li key={`${entry.label}-${index}`} className="flex items-start justify-between gap-3 py-1.5">
          <div className="min-w-0">
            <div className="font-medium text-text-primary">{entry.label}</div>
            <div className="text-text-muted">{[entry.date, entry.detail].filter(Boolean).join(' · ')}</div>
          </div>
          <span className="shrink-0 tabular-nums font-semibold">{entry.quantity > 0 ? '+' : ''}{units(entry.quantity)}</span>
        </li>
      ))}
    </ul>
  )

const Section: React.FC<{ title: string; total: number; hint: string; children: React.ReactNode }> = ({ title, total, hint, children }) => (
  <section className="rounded-lg border border-border p-3">
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      <span className="text-sm font-semibold tabular-nums">{units(total)}</span>
    </div>
    <p className="mb-2 text-xs text-text-muted">{hint}</p>
    {children}
  </section>
)

const Simple: React.FC<{ title: string; hint: string; section: BreakdownSection; empty: string }> = ({ title, hint, section, empty }) => (
  <Section title={title} total={section.total} hint={hint}>
    <EntryList entries={section.entries} empty={empty} />
  </Section>
)

/** How one SKU's live figures were formed, entry by entry, including what the PO figure leaves out because a container carries it. */
export const InvpBreakdownModal: React.FC<{ productId: number | null; channel: InvpChannelFilter; marketplaces?: InvpMarketplace[]; onClose: () => void }> = ({ productId, channel, marketplaces, onClose }) => {
  const { data, isFetching, isError } = useGetChannelInvpBreakdownQuery({ productId: productId ?? 0, channel, marketplaces }, { skip: productId === null })
  return (
    <Modal isOpen={productId !== null} onClose={onClose} size="xl" closeOnEscape closeOnBackdropClick title={data ? `${data.product.sku}: how the figures are formed` : 'How the figures are formed'}>
      {isFetching && !data ? (
        <div className="flex min-h-[10rem] items-center justify-center"><Spinner /></div>
      ) : isError || !data ? (
        <p className="text-sm text-danger-600">Could not load the breakdown.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-text-muted">As of {data.asOf}. Each figure lists what is counted, newest first; nothing is counted twice across the sections.</p>
          <Simple title="Warehouse" hint="Our warehouse now, and the movements in and out over the last 14 days." section={data.stock.warehouse} empty="No movements in the last 14 days." />
          <Simple title="Platform" hint="The channels' own count now, and Amazon's daily closing balances (listed for history, not added again)." section={data.stock.platform} empty="No channel listing is mapped." />
          <Simple title="Shipping (FBA / WFS)" hint="Shipments scanned out and not fully received: shipped less received." section={data.stock.shipping} empty="No shipment is on its way." />
          <Section title="Containers" total={data.containers.total} hint="Containers not delivered yet, counted from the day they sail. Packaging-list units in these are not in the PO figure.">
            <EntryList entries={data.containers.entries} empty="No container is on its way." />
            {data.containers.delivered.length > 0 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-text-muted">Recently delivered (in warehouse stock, not counted here)</summary>
                <EntryList entries={data.containers.delivered} empty="" />
              </details>
            )}
          </Section>
          <Section title="Purchase orders" total={data.purchaseOrders.total} hint={data.purchaseOrders.note}>
            {data.purchaseOrders.orders.length === 0 ? (
              <p className="text-xs text-text-muted">No open PO is waiting on this SKU.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {data.purchaseOrders.orders.map((order) => (
                  <li key={order.label} className="py-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium text-text-primary">{order.label} · {order.destination}</div>
                        <div className="text-text-muted">{order.supplier} · {order.status} · ready {order.expected}</div>
                      </div>
                      <span className="shrink-0 tabular-nums font-semibold">+{units(order.counted)}</span>
                    </div>
                    <div className="mt-1 text-text-muted">
                      Ordered {units(order.ordered)}
                      {order.inContainers.map((share) => (
                        <span key={share.container}> − {units(share.units)} in {share.container} ({share.status}, counted under Containers)</span>
                      ))}
                      {' '}= {units(order.counted)} still to ship
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      )}
    </Modal>
  )
}
