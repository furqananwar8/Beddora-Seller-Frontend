'use client'

import React, { useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { SignaturePad } from '@/components/signature-pad/SignaturePad'
import { ScanCaptureField } from '@/features/barcode/ScanCaptureField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { Tabs } from '@/design-system/tabs'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useOrderHold } from './useOrderHold'
import { useConfirmHandoverMutation, type ReadyHandoverOrder } from '@/services/api/scanHandover.api'
import { cn } from '@/utils/cn'
import { OrderLink, SkuLink, orderKey } from './OrderLinks'
import { useTrackingScan } from './useTrackingScan'

interface ScanTrackingModalProps {
  orders: ReadyHandoverOrder[]
  onClose: () => void
  onGrouped: (handover: { id: number; reference: string }) => void
}

/** One order per tab: scan its tracking, move on, then confirm the group with an optional signature. */
export const ScanTrackingModal: React.FC<ScanTrackingModalProps> = ({ orders, onClose, onGrouped }) => {
  // The orders still in this group: one drops out when someone else took it after this person's hold lapsed
  const [live, setLive] = useState(orders)
  const [lostNotice, setLostNotice] = useState('')
  const recheck = useOrderHold(live, (busy) => {
    setLive((current) => current.filter((order) => !busy.some((taken) => orderKey(taken) === orderKey(order))))
    setLostNotice(`${busy.map((taken) => taken.orderId).join(', ')} ${busy.length === 1 ? 'was' : 'were'} taken by ${[...new Set(busy.map((taken) => taken.by))].join(', ')} while your session was inactive, so ${busy.length === 1 ? 'it was' : 'they were'} removed from this group. Their trackings are untouched.`)
  })
  const scan = useTrackingScan(live, () => void recheck())
  const [step, setStep] = useState<'scan' | 'confirm'>('scan')
  const [signature, setSignature] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [confirmHandover, { isLoading: confirming }] = useConfirmHandoverMutation()
  const { success, failure } = useApiFeedback()

  const tabs = live.map((order, index) => ({ id: String(index), label: `${scan.trackings[orderKey(order)] ? '✓ ' : ''}${order.orderId}` }))

  const requestClose = () => (scan.savedHere.length > 0 ? setLeaving(true) : onClose())

  const confirm = async () => {
    try {
      const handover = await confirmHandover({ orders: live.map(({ market, orderId }) => ({ market, orderId })), signature: signature || undefined }).unwrap()
      success(`${handover.reference} created`)
      onGrouped(handover)
    } catch (error) {
      failure(error, 'Could not create the handover')
    }
  }

  return (
    <>
      <Modal isOpen onClose={requestClose} title={step === 'scan' ? 'Scan tracking numbers' : 'Confirm handover'} size="2xl">
        {lostNotice && <p role="alert" className="mb-4 rounded-md bg-warning-50 px-3 py-2 text-sm text-warning-700">{lostNotice}</p>}
        {live.length === 0 ? (
          <div className="flex justify-end border-t border-border pt-4">
            <Button type="button" onClick={onClose}>Close</Button>
          </div>
        ) : step === 'scan' ? (
          <>
            <Tabs items={tabs} activeTab={String(scan.active)} onChange={(id) => scan.select(Number(id))} className="mb-4 w-full flex-wrap gap-1" />
            <div className="grid gap-4 md:grid-cols-2">
              <OrderPanel order={scan.current} />
              <ScanPanel scan={scan} />
            </div>
            <div className="mt-6 flex items-center justify-between gap-2 border-t border-border pt-4">
              <span className="text-sm text-text-muted">{scan.tracked} of {live.length} tracked</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={requestClose}>
                  Cancel
                </Button>
                <Button type="button" disabled={!scan.allTracked || scan.phase === 'saving'} onClick={() => { scan.disarm(); setStep('confirm') }}>
                  Review &amp; confirm
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <p role="note" className="mb-4 rounded-md bg-primary-50 px-3 py-2 text-sm text-primary-700">
              Check the trackings below. They are added to their orders on Shipping &gt; Orders only when you confirm; until then no order is changed.
            </p>
            <table className="mb-4 w-full text-sm">
              <thead className="text-xs text-text-muted">
                <tr>
                  <th className="py-1 text-left font-medium">Order</th>
                  <th className="py-1 text-left font-medium">Tracking</th>
                </tr>
              </thead>
              <tbody>
                {live.map((order) => (
                  <tr key={orderKey(order)} className="border-t border-border">
                    <td className="py-1.5"><OrderLink orderId={order.orderId} /></td>
                    <td className="py-1.5 font-mono text-xs">{scan.trackings[orderKey(order)]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mb-1 text-sm font-medium text-text-primary">
              Signature <span className="ml-1 rounded-full bg-secondary-100 px-2 py-0.5 text-[10px] font-bold text-text-muted">Optional</span>
            </p>
            <SignaturePad value={signature} onChange={setSignature} />
            <div className="mt-6 flex items-center justify-between gap-2 border-t border-border pt-4">
              <span className="text-xs text-text-muted">You can confirm without a signature; the PDF then shows an empty signature line.</span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep('scan')} disabled={confirming}>
                  Back
                </Button>
                <Button type="button" onClick={confirm} isLoading={confirming}>
                  Confirm &amp; generate PDF
                </Button>
              </div>
            </div>
          </>
        )}
      </Modal>
      <ConfirmDialog
        isOpen={leaving}
        title="Leave without grouping?"
        confirmLabel="Keep saved trackings"
        secondaryLabel="Undo them"
        cancelLabel="Back to scanning"
        onClose={() => setLeaving(false)}
        onConfirm={onClose}
        onSecondary={() => void scan.undoSaved().then(onClose).catch((error) => failure(error, 'Could not undo the trackings'))}
      >
        {scan.savedHere.length} {scan.savedHere.length === 1 ? 'tracking was' : 'trackings were'} scanned but not confirmed, so the orders are unchanged. Keep them for next time (the orders stay ungrouped), or undo them.
      </ConfirmDialog>
    </>
  )
}

const OrderPanel: React.FC<{ order: ReadyHandoverOrder }> = ({ order }) => (
  <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2 text-sm">
    <dt className="text-text-muted">Order</dt>
    <dd><OrderLink orderId={order.orderId} /></dd>
    <dt className="text-text-muted">SKU</dt>
    <dd>{order.lines.map((line, index) => <div key={index}><SkuLink sku={line.sku} /></div>)}</dd>
    <dt className="text-text-muted">Qty</dt>
    <dd>{order.lines.map((line, index) => <div key={index}>{line.quantity}</div>)}</dd>
    <dt className="text-text-muted">Scanned out</dt>
    <dd>{new Date(order.scannedOutAt).toLocaleDateString('en-CA')}</dd>
  </dl>
)

/** The scanner side of the open order: waiting, armed, the tracking it has, or what went wrong. */
const ScanPanel: React.FC<{ scan: ReturnType<typeof useTrackingScan> }> = ({ scan }) => {
  const [manual, setManual] = useState('')
  const tracking = scan.trackings[orderKey(scan.current)]
  const box = 'flex min-h-[11rem] flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-center'

  if (scan.phase === 'saving') return <div className={cn(box, 'border-primary-500 bg-primary-50')}><b className="text-primary-700">Checking…</b><span className="text-xs text-text-muted">Saving the tracking to the order</span></div>

  if (scan.phase === 'armed')
    return (
      <div className={cn(box, 'border-dashed border-text-primary')}>
        <ScanCaptureField onScan={(code) => void scan.submit(code.barcode)} />
        <b>● Ready: pull the scanner trigger</b>
        {scan.notice?.kind === 'error' && <p className="text-sm text-danger-600">{scan.notice.text}</p>}
        <Button type="button" variant="outline" size="sm" onClick={scan.disarm}>Stop scanning</Button>
      </div>
    )

  if (scan.notice?.kind === 'timeout')
    return (
      <div className={cn(box, 'border-danger-500 bg-danger-50')}>
        <b className="text-danger-600">No scan received</b>
        <Button type="button" variant="outline" size="sm" onClick={scan.arm}>Try again</Button>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) void scan.submit(manual).then(() => setManual('')) }}>
          <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Type the tracking #" className="ds-input ds-input-default rounded-lg" aria-label="Tracking number" />
          <Button type="submit" size="sm" disabled={!manual.trim()}>Save</Button>
        </form>
      </div>
    )

  if (tracking)
    return (
      <div className={cn(box, 'border-success-500 bg-success-50')}>
        <b className="text-success-700">✓ Tracked</b>
        <span className="font-mono text-lg font-bold">{tracking}</span>
        <span className="text-xs text-text-muted">Added to the order when you confirm the handover</span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={scan.arm}>Re-scan</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void scan.cancelScan()}>Cancel scan</Button>
        </div>
      </div>
    )

  return (
    <div className={cn(box, 'border-dashed border-border bg-secondary-50')}>
      <span className="text-sm text-text-muted">Waiting for scan…</span>
      <Button type="button" onClick={scan.arm}>Scan tracking</Button>
    </div>
  )
}
