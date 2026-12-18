'use client'

import React from 'react'
import { useSearchParams } from 'next/navigation'
import type { RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { useGetSkuChangeQuery, useGetSkuChangesQuery, type SkuChangeRequest } from '@/services/api/skuChange.api'
import type { ChannelOrderLine, OrderListItem } from '../../types'
import { ChangeSkuDialog } from './ChangeSkuDialog'
import { RequestSkuChangeDialog } from './RequestSkuChangeDialog'

export interface SkuChangeTarget {
  row: OrderListItem
  line: ChannelOrderLine
}

export const orderAttr = (row: Pick<OrderListItem, 'channel' | 'market' | 'orderId'>) => `${row.channel}|${row.market}|${row.orderId}`

/**
 * Request SKU change on the Orders table: the row-action items for each line, the three dialogs, and the
 * notification deep link (?skuChange=id) that highlights the order and scrolls the table to its Action column.
 */
export function useSkuChange(rows: OrderListItem[], canRequest: boolean) {
  const keys = [...new Set(rows.filter((row) => row.origin === 'CHANNEL').map(orderAttr))].join(',')
  const { data: requests = [] } = useGetSkuChangesQuery(keys, { skip: !keys })
  const [requesting, setRequesting] = React.useState<SkuChangeTarget | null>(null)
  const [changing, setChanging] = React.useState<SkuChangeRequest | null>(null)

  const linked = Number(useSearchParams().get('skuChange')) || 0
  const { data: linkedRequest } = useGetSkuChangeQuery(linked, { skip: !linked })
  const highlighted = linkedRequest ? `${linkedRequest.channel}|${linkedRequest.market}|${linkedRequest.orderId}` : null
  const found = highlighted !== null && keys.split(',').includes(highlighted)
  React.useEffect(() => {
    if (!found) return
    const row = document.querySelector(`[data-order="${highlighted}"]`)
    row?.querySelector('[data-action-cell]')?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'end' })
  }, [found, highlighted])

  const open = (row: OrderListItem, line: ChannelOrderLine) =>
    requests.find((request) => request.channel === row.channel && request.market === row.market && request.orderId === row.orderId && request.lineNumber === line.lineNumber && (request.status === 'PENDING' || request.status === 'APPROVED'))

  const itemsFor = (row: OrderListItem): RowActionItem[] => {
    // only a channel order that is still to book can have its SKU changed
    if (row.origin !== 'CHANNEL' || row.fulfillment !== 'TO_BOOK') return []
    return row.lines.flatMap((line): RowActionItem[] => {
      const suffix = row.lines.length > 1 ? ` · ${line.sku}` : ''
      const request = open(row, line)
      const key = `sku-change-${line.lineNumber}`
      if (!request) return canRequest ? [{ key, label: `Request SKU change${suffix}`, onSelect: () => setRequesting({ row, line }) }] : []
      // approving and rejecting happen on Shipping > SKU Change Requests
      if (request.status === 'PENDING') return [{ key, label: `SKU change requested${suffix}`, onSelect: () => undefined, disabled: true, disabledReason: 'Waiting for an approver' }]
      return request.can.apply
        ? [{ key, label: `Change SKU${suffix}`, onSelect: () => setChanging(request) }]
        : [{ key, label: `SKU change approved${suffix}`, onSelect: () => undefined, disabled: true, disabledReason: `${request.requestedBy?.name ?? 'The requester'} can now change the SKU` }]
    })
  }

  /** The status of the line's latest request, under its SKU: pending, approved, or rejected with the approver's full reason. */
  const tagFor = (row: OrderListItem, line: ChannelOrderLine): React.ReactNode => {
    const latest = requests.filter((request) => request.channel === row.channel && request.market === row.market && request.orderId === row.orderId && request.lineNumber === line.lineNumber && request.status !== 'APPLIED').pop()
    if (!latest) return null
    if (latest.status === 'REJECTED')
      return (
        <span className="mt-1 block">
          <span className="inline-block rounded-full bg-danger-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-danger-700">✕ SKU change rejected</span>
          <span className="mx-auto mt-1 block max-w-[16rem] whitespace-normal break-words font-sans text-[11px] leading-snug text-text-muted">
            <b className="text-text-secondary">{latest.decidedBy?.name ?? 'An approver'}:</b> {latest.decisionNote}
          </span>
        </span>
      )
    const pending = latest.status === 'PENDING'
    return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 font-sans text-[10px] font-semibold ${pending ? 'bg-warning-50 text-warning-700' : 'bg-sky-50 text-sky-700'}`}>{pending ? '⏳ SKU change pending' : '✓ SKU change approved'}</span>
  }

  const dialogs = (
    <>
      <RequestSkuChangeDialog target={requesting} onClose={() => setRequesting(null)} />
      <ChangeSkuDialog request={changing} row={changing ? (rows.find((row) => orderAttr(row) === `${changing.channel}|${changing.market}|${changing.orderId}`) ?? null) : null} onClose={() => setChanging(null)} />
    </>
  )

  return { itemsFor, tagFor, dialogs, highlighted: found ? highlighted : null }
}
