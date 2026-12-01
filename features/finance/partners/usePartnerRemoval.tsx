'use client'

import React, { useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import type { PartnerListItem } from '@/services/api/finance.api'
import { PARTNER_KIND, usePartnerApi, type PartnerKind } from './partnerKind'
import { useFinanceFeedback } from '../shared/useFinanceFeedback'

type Pending = { kind: 'one'; partner: Pick<PartnerListItem, 'id' | 'name'> } | { kind: 'many'; ids: number[] }

/**
 * Deleting one partner (row action) or several (checkboxes), each behind a confirm. Partners with history
 * (requests, orders, invoices, quotes) are kept by the server; the result says which and why.
 */
export function usePartnerRemoval(onRemoved?: (ids: number[]) => void, kind: PartnerKind = PARTNER_KIND) {
  const api = usePartnerApi(kind)
  const { success, failure, info } = useFinanceFeedback()
  const [deleteOne, one] = api.useRemove()
  const [deleteMany, many] = api.useRemoveMany()
  const [pending, setPending] = useState<Pending | null>(null)
  const busy = one.isLoading || many.isLoading

  const confirm = async () => {
    if (!pending) return
    try {
      if (pending.kind === 'one') {
        await deleteOne(pending.partner.id).unwrap()
        success(`${pending.partner.name} deleted`)
        onRemoved?.([pending.partner.id])
      } else {
        const { removed, skipped } = await deleteMany(pending.ids).unwrap()
        if (removed.length) success(`${removed.length} ${removed.length === 1 ? kind.noun : kind.plural} deleted`)
        skipped.forEach((partner) => info(partner.reason))
        onRemoved?.(removed)
      }
    } catch (error) {
      failure(error, 'Could not delete')
    } finally {
      setPending(null)
    }
  }

  const dialog = (
    <ConfirmDialog
      isOpen={pending !== null}
      title={pending?.kind === 'many' ? `Delete ${pending.ids.length} ${kind.plural}` : `Delete ${kind.noun}`}
      confirmLabel="Delete"
      tone="danger"
      busy={busy}
      onConfirm={confirm}
      onClose={() => setPending(null)}
    >
      {pending?.kind === 'one' ? (
        <>
          Delete <strong>{pending.partner.name}</strong>?
        </>
      ) : (
        `Delete the ${pending?.ids.length ?? 0} selected ${kind.plural}?`
      )}{' '}
      {kind.typed ? 'Partners with payment requests, purchase orders, invoices or price quotes are kept.' : 'Customers with stock dispatches are kept.'}
    </ConfirmDialog>
  )

  return {
    askOne: (partner: Pick<PartnerListItem, 'id' | 'name'>) => setPending({ kind: 'one', partner }),
    askMany: (ids: number[]) => ids.length && setPending({ kind: 'many', ids }),
    dialog,
  }
}
