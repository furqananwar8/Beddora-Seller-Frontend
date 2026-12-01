'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { useGetShipmentReceivingQuery, useResolveShipmentDifferenceMutation } from '@/services/api/inboundShipments.api'

const KIND_LABEL = { SCANNED_OUT: 'Scanned out of our warehouse', SHIPPED: 'Marked shipped', RECEIVED: 'Received by the channel' } as const
const STATE_LABEL = { open: 'Not in channel inventory yet', absorbed: 'In channel inventory', unmatched: 'Not matched by the channel feed after 7 days' } as const
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** Where a scanned-out shipment is on its way to becoming channel inventory: what was received and when, and any shortfall. */
export const ReceivingTimeline: React.FC<{ shipmentId: string; channelName: string }> = ({ shipmentId, channelName }) => {
  const { data, isLoading, isError } = useGetShipmentReceivingQuery(shipmentId)
  const [resolve, { isLoading: isResolving }] = useResolveShipmentDifferenceMutation()

  if (isLoading) return <Spinner />
  if (isError || !data) return <p className="text-xs text-text-muted">Receiving details could not be loaded.</p>

  const open = data.discrepancies.filter((d) => !d.resolvedAt)
  return (
    <div className="space-y-3 rounded-lg border border-border bg-white p-4">
      <h4 className="text-sm font-semibold">Receiving at {channelName}</h4>

      <ol className="space-y-1.5 text-sm">
        {data.events.map((event, index) => (
          <li key={index} className="flex flex-wrap items-baseline gap-x-2">
            <span className="w-40 shrink-0 text-xs text-text-muted">{when(event.at)}</span>
            <span>
              {KIND_LABEL[event.kind]}
              {event.kind === 'RECEIVED' && ` · ${event.channelSku} × ${event.units}`}
            </span>
            {event.state && <span className="text-xs text-text-muted">({STATE_LABEL[event.state]})</span>}
          </li>
        ))}
        {data.events.every((event) => event.kind !== 'RECEIVED') && <li className="text-xs text-text-muted">{channelName} has not confirmed any units yet.</li>}
      </ol>

      {data.lines.some((line) => line.awaitingInInventory > 0) && (
        <p className="text-xs text-text-muted">
          Counted in channel inventory meanwhile: {data.lines.filter((line) => line.awaitingInInventory > 0).map((line) => `${line.channelSku} (${line.awaitingInInventory})`).join(', ')}.
        </p>
      )}

      {data.discrepancies.length > 0 && (
        <div className="space-y-1.5">
          <h5 className="text-xs font-semibold uppercase text-warning-700">Differences</h5>
          {data.discrepancies.map((d) => (
            <div key={d.channelSku} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {d.channelSku}: sent {d.sent}, received {d.received}
                {d.damaged > 0 && `, damaged ${d.damaged}`}
                {d.resolvedAt && <span className="ml-2 text-xs text-text-muted">resolved{d.note ? ` · ${d.note}` : ''}</span>}
              </span>
              {!d.resolvedAt && (
                <Button variant="outline" size="sm" disabled={isResolving} onClick={() => resolve({ id: shipmentId, channelSku: d.channelSku })}>
                  Mark resolved
                </Button>
              )}
            </div>
          ))}
          {open.length === 0 && <p className="text-xs text-text-muted">All differences are resolved.</p>}
        </div>
      )}
    </div>
  )
}
