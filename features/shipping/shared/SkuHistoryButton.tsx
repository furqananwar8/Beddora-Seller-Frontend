'use client'

import React from 'react'
import { History } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/dialog/Dialog'
import { shortDateTime } from '../shippingMeta'
import type { LineSkuChange } from '../types'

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
              <li key={`${change.changedAt}-${change.toSku}`} className="text-sm">
                <span className="font-mono text-xs text-text-muted line-through">{change.fromSku}</span>
                <span className="mx-2 text-text-muted">→</span>
                <span className="font-mono text-xs text-text-primary">{change.toSku}</span>
                <span className="block text-xs text-text-muted">{shortDateTime(change.changedAt)}</span>
                {change.request && (
                  <span className="block text-xs text-text-muted">
                    SKU change request · asked by {change.request.requestedBy ?? '—'} · approved by {change.request.approvedBy ?? '—'}
                    <span className="block">Reason: {change.request.reason}</span>
                  </span>
                )}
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
