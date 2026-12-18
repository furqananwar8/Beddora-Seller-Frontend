'use client'

import React from 'react'
import { useSearchParams } from 'next/navigation'
import type { RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { useGetSkuChangeQuery, useGetSkuChangesQuery, type SkuChangeRequest } from '@/services/api/skuChange.api'
import type { ChannelOrderLine, OrderListItem } from '../../types'
import { ChangeSkuDialog } from './ChangeSkuDialog'
import { DecideSkuChangeDialog } from './DecideSkuChangeDialog'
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
  const [deciding, setDeciding] = React.useState<SkuChangeRequest | null>(null)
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
      if (request.status === 'PENDING') {
        return request.can.decide
          ? [{ key, label: `Approve SKU change request${suffix}`, onSelect: () => setDeciding(request) }]
          : [{ key, label: `SKU change requested${suffix}`, onSelect: () => undefined, disabled: true, disabledReason: 'Waiting for an approver' }]
      }
      return request.can.apply
        ? [{ key, label: `Change SKU${suffix}`, onSelect: () => setChanging(request) }]
        : [{ key, label: `SKU change approved${suffix}`, onSelect: () => undefined, disabled: true, disabledReason: `${request.requestedBy?.name ?? 'The requester'} can now change the SKU` }]
    })
  }

  const dialogs = (
    <>
      <RequestSkuChangeDialog target={requesting} onClose={() => setRequesting(null)} />
      <DecideSkuChangeDialog request={deciding} onClose={() => setDeciding(null)} />
      <ChangeSkuDialog request={changing} row={changing ? (rows.find((row) => orderAttr(row) === `${changing.channel}|${changing.market}|${changing.orderId}`) ?? null) : null} onClose={() => setChanging(null)} />
    </>
  )

  return { itemsFor, dialogs, highlighted: found ? highlighted : null }
}
