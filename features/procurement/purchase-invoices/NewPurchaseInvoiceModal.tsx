'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SelectionCheckbox } from '@/components/selection-checkbox/SelectionCheckbox'
import { FormField } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useGetPurchaseInvoiceBatchesQuery, type InvoiceableBatch } from '@/services/api/procurement.api'
import { newPurchaseInvoiceHref } from '../shared/poMeta'

const units = (value: number) => value.toLocaleString('en-CA')

/** "x units from n final packaging lists": what is left to invoice from the batch. */
const batchSummary = (batch: InvoiceableBatch) => `${units(batch.lines.reduce((sum, line) => sum + line.units, 0))} units from ${batch.plNos.length} final packaging ${batch.plNos.length === 1 ? 'list' : 'lists'} (${batch.plNos.join(', ')})`

/**
 * "Create purchase invoice" from a purchase order: the PO is already chosen; pick the batches (those with a final packaging list)
 * the invoice is raised from, then fill it in on its own page. A bill with no PO is raised from the invoice screen instead.
 */
export const NewPurchaseInvoiceModal: React.FC<{ purchaseOrder: { id: number; poNo: string } | null; onClose: () => void }> = ({ purchaseOrder, onClose }) => {
  const router = useRouter()
  const { data: batches, isFetching } = useGetPurchaseInvoiceBatchesQuery(purchaseOrder?.id ?? 0, { skip: !purchaseOrder })
  // Every batch is ticked; untick the ones this invoice is not for
  const [skipped, setSkipped] = useState<number[]>([])
  const picked = (batches ?? []).filter((batch) => !skipped.includes(batch.id))
  const toggle = (id: number) => setSkipped((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))

  const close = () => {
    setSkipped([])
    onClose()
  }

  return (
    <Modal isOpen={purchaseOrder !== null} onClose={close} title="Create purchase invoice" size="md" closeOnEscape>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">
          Purchase order <span className="font-semibold text-text-primary">{purchaseOrder?.poNo}</span>
        </p>
        <FormField label="Batches" htmlFor="pi-new-batches" required hint="Only batches with a final packaging list can be invoiced; units already invoiced are left out">
          <div id="pi-new-batches" className="flex flex-col gap-2">
            {isFetching && <p className="text-sm text-text-muted">Loading batches...</p>}
            {!isFetching && batches?.length === 0 && <p className="text-sm text-text-muted">No batch of this purchase order has a final packaging list left to invoice.</p>}
            {(batches ?? []).map((batch) => (
              <label key={batch.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <SelectionCheckbox checked={!skipped.includes(batch.id)} onChange={() => toggle(batch.id)} label={`Invoice ${batch.label}`} />
                <span className="font-medium">{batch.label}</span>
                <span className="text-text-secondary">· {batchSummary(batch)}</span>
              </label>
            ))}
          </div>
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="button" disabled={picked.length === 0} onClick={() => purchaseOrder && router.push(newPurchaseInvoiceHref(purchaseOrder.id, picked.map((batch) => batch.id)))}>
            Continue
          </Button>
        </div>
      </div>
    </Modal>
  )
}
