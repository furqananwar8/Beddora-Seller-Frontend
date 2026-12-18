'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { fieldClass } from '@/components/form-field/FormField'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useDebounce } from '@/hooks/useDebounce'
import { cn } from '@/utils/cn'
import { useApplySkuChangeMutation, useSearchSkuChangeOptionsQuery, type SkuChangeRequest } from '@/services/api/skuChange.api'
import type { OrderListItem } from '../../types'

/** The requester picks the new SKU once approved: only listings of the order's own channel and marketplace are offered. */
export const ChangeSkuDialog: React.FC<{ request: SkuChangeRequest | null; row: OrderListItem | null; onClose: () => void }> = ({ request, row, onClose }) => {
  const { success, failure } = useApiFeedback()
  const [apply, { isLoading: saving }] = useApplySkuChangeMutation()
  const [search, setSearch] = React.useState('')
  const [picked, setPicked] = React.useState<string | null>(null)
  const term = useDebounce(search, 300)
  const options = useSearchSkuChangeOptionsQuery({ channel: request?.channel ?? '', market: request?.market ?? '', search: term }, { skip: !request })

  const close = () => {
    setSearch('')
    setPicked(null)
    onClose()
  }
  const save = async () => {
    if (!request || !picked) return
    try {
      await apply({ id: request.id, toSku: picked }).unwrap()
      success(`SKU changed to ${picked}.`)
      close()
    } catch (error) {
      failure(error, 'Could not change the SKU')
    }
  }

  return (
    <Modal isOpen={!!request} onClose={close} title="Change SKU" size="md">
      {request && (
        <div className="space-y-4 text-sm">
          <p>
            Order <b>{request.orderId}</b> · existing SKU <span className="font-mono">{request.fromSku}</span>
          </p>
          <input autoFocus aria-label="Search SKU" placeholder="Search the new SKU" value={search} onChange={(event) => setSearch(event.target.value)} className={fieldClass()} />
          <ul className="max-h-64 divide-y divide-border overflow-auto rounded-lg border border-border">
            {options.isFetching && <li className="p-3 text-text-muted">Searching…</li>}
            {!options.isFetching && options.data?.length === 0 && <li className="p-3 text-text-muted">No SKU of this channel and marketplace matches.</li>}
            {options.data?.map((option) => (
              <li key={`${option.marketplace}:${option.sku}`}>
                <button type="button" onClick={() => setPicked(option.sku)} className={cn('flex w-full items-center gap-2 p-3 text-left hover:bg-secondary-50', picked === option.sku && 'bg-secondary-100')}>
                  <MarketplaceFlag marketplace={row?.marketCountry ?? option.marketplace} />
                  <span className="font-mono text-xs">{option.sku}</span>
                  {option.title && <span className="truncate text-text-muted">{option.title}</span>}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!picked || picked === request.fromSku || saving}>
              {saving ? 'Saving…' : 'Change SKU'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
