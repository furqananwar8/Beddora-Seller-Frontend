'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SelectionCheckbox } from '@/components/selection-checkbox/SelectionCheckbox'
import { FormField } from '@/components/form-field/FormField'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useGetProcurementPurchaseOrdersQuery, useGetPurchaseInvoiceBatchesQuery, type PoStatus, type PurchaseOrderListItem } from '@/services/api/procurement.api'
import { useDebounce } from '@/utils/debounce'
import { DESTINATION_LABEL, PO_STATUS_META, isApprovedPo, newPurchaseInvoiceHref } from '../shared/poMeta'

/** Only an approved purchase order can be invoiced. */
const APPROVED_STATUSES = (Object.keys(PO_STATUS_META) as PoStatus[]).filter((status) => isApprovedPo({ status }))

/** "Create purchase invoice" from the invoice list: pick the approved purchase order it is raised from, then fill it in on its own page. */
export const NewPurchaseInvoiceModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const router = useRouter()
  const [po, setPo] = useState<PurchaseOrderListItem | null>(null)
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search.trim(), 300)
  const { data, isFetching } = useGetProcurementPurchaseOrdersQuery({ page: 1, limit: 20, search: debounced, statuses: APPROVED_STATUSES }, { skip: !isOpen })

  // Batches with a final packaging list are all ticked; untick the ones this invoice is not for
  const { data: invoiceable, isFetching: loadingBatches } = useGetPurchaseInvoiceBatchesQuery(po?.id ?? 0, { skip: !po })
  const [skipped, setSkipped] = useState<number[]>([])
  const picked = (invoiceable ?? []).filter((batch) => !skipped.includes(batch.id))
  const toggle = (id: number) => setSkipped((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))

  const close = () => {
    setPo(null)
    setSkipped([])
    setSearch('')
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={close} title="Create purchase invoice" size="md" closeOnEscape className="sm:overflow-visible">
      <div className="flex flex-col gap-4">
        <FormField label="Purchase order" htmlFor="pi-new-po" required hint="The approved purchase order this invoice is raised from">
          <SearchableSelect<PurchaseOrderListItem>
            id="pi-new-po"
            value={po}
            onChange={(next) => {
              setPo(next)
              setSkipped([])
            }}
            options={data?.data ?? []}
            getKey={(item) => item.id}
            getLabel={(item) => `${item.poNo} ${item.supplier.name}`}
            renderOption={(item) => (
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium">
                  {item.poNo} <span className="font-normal text-text-secondary">· {item.supplier.name}</span>
                </span>
                <span className="shrink-0 text-xs text-text-muted">{DESTINATION_LABEL[item.destination]}</span>
              </span>
            )}
            search={search}
            onSearchChange={setSearch}
            loading={isFetching}
            placeholder="Select the purchase order"
            searchPlaceholder="PO number or supplier..."
            emptyText="No approved purchase order matches."
          />
        </FormField>
        {po && (
          <FormField label="Batches" htmlFor="pi-new-batches" required hint="Only batches with a final packaging list can be invoiced; units already invoiced are left out">
            <div id="pi-new-batches" className="flex flex-col gap-2">
              {loadingBatches && <p className="text-sm text-text-muted">Loading batches...</p>}
              {!loadingBatches && invoiceable?.length === 0 && <p className="text-sm text-text-muted">No batch of this purchase order has a final packaging list left to invoice.</p>}
              {(invoiceable ?? []).map((batch) => (
                <label key={batch.id} className="flex cursor-pointer items-center gap-2 text-sm">
                  <SelectionCheckbox checked={!skipped.includes(batch.id)} onChange={() => toggle(batch.id)} label={`Invoice ${batch.label}`} />
                  <span className="font-medium">{batch.label}</span>
                  <span className="text-text-secondary">
                    · {batch.plNo} · {batch.lines.length} {batch.lines.length === 1 ? 'SKU' : 'SKUs'} · {batch.lines.reduce((sum, line) => sum + line.units, 0).toLocaleString('en-CA')} units
                  </span>
                </label>
              ))}
            </div>
          </FormField>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="button" disabled={!po || picked.length === 0} onClick={() => po && router.push(newPurchaseInvoiceHref(po.id, picked.map((batch) => batch.id)))}>
            Continue
          </Button>
        </div>
      </div>
    </Modal>
  )
}
