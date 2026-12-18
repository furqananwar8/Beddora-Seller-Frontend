'use client'

import React from 'react'
import { ArrowRight, History } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/dialog/Dialog'
import { shortDateTime } from '../shippingMeta'
import type { LineSkuChange } from '../types'

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <>
    <dt className="text-text-muted">{label}</dt>
    <dd className="text-text-primary">{value}</dd>
  </>
)

/**
 * A small icon beside a line's SKU when the SKU was changed on the channel while the order was still to book;
 * it opens the line's history, oldest first. Renders nothing for lines that never changed.
 */
export const SkuHistoryButton: React.FC<{ sku: string; history?: LineSkuChange[] }> = ({ sku, history }) => {
  const [open, setOpen] = React.useState(false)
  if (!history?.length) return null
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setOpen(true)
        }}
        title="SKU was changed: see history"
        aria-label={`SKU history of ${sku}`}
        className="ml-1 inline-flex align-middle text-warning-600 hover:text-warning-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <History className="h-3.5 w-3.5" />
      </button>
      <Dialog open={open} onOpenChange={setOpen} dismissible>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>SKU history</DialogTitle>
            <DialogDescription>Changed on the channel, or by an approved SKU change request, while this order was still to book. Booked and shipped orders keep their SKU.</DialogDescription>
          </DialogHeader>
          <ol className="mt-4 space-y-3">
            {history.map((change) => (
              <li key={`${change.changedAt}-${change.toSku}`} className="rounded-md border border-border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="rounded bg-danger-50 px-2 py-0.5 text-danger-700 line-through">{change.fromSku}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden />
                  <span className="rounded bg-success-50 px-2 py-0.5 text-success-700">{change.toSku}</span>
                </div>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                  <Row label="Date" value={shortDateTime(change.changedAt)} />
                  {change.request ? (
                    <>
                      <Row label="Requested by" value={change.request.requestedBy ?? '—'} />
                      <Row label="Approved by" value={change.request.approvedBy ?? '—'} />
                      <Row label="Reason" value={change.request.reason} />
                    </>
                  ) : (
                    <Row label="Changed by" value="The channel" />
                  )}
                </dl>
              </li>
            ))}
          </ol>
          <DialogFooter className="mt-4">
            <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-border px-3 py-1.5 text-sm">
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
