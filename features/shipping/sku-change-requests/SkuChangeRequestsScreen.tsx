'use client'

import React from 'react'
import { Paperclip } from 'lucide-react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { RowActionsMenu, type RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Spinner } from '@/design-system/loaders'
import { Tabs } from '@/design-system/tabs/Tabs'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { cn } from '@/utils/cn'
import { useDecideSkuChangeMutation, useGetSkuChangeQueueQuery, type SkuChangeQueueStatus, type SkuChangeRequest } from '@/services/api/skuChange.api'
import { ChannelBadge } from '../shared/ChannelBadge'
import { shortDateTime } from '../shippingMeta'
import type { PlatformId } from '../types'
import { AttachmentsDialog } from './AttachmentsDialog'
import { RejectDialog } from './RejectDialog'

const HEAD = 'px-4 py-3 text-center align-middle text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-4 py-3 text-center align-middle text-sm'

const TABS: Array<{ id: SkuChangeQueueStatus; label: string }> = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
]

/** Shipping > SKU Change Requests: the requests waiting for the signed-in approver, and what was decided. */
export const SkuChangeRequestsScreen: React.FC = () => {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { success, failure } = useApiFeedback()
  const status = (TABS.find((tab) => tab.id === params.get('status'))?.id ?? 'PENDING') as SkuChangeQueueStatus
  const highlighted = Number(params.get('request')) || null
  const { data = [], isLoading, isError } = useGetSkuChangeQueueQuery(status)
  const [decide, { isLoading: deciding }] = useDecideSkuChangeMutation()
  const [rejecting, setRejecting] = React.useState<SkuChangeRequest | null>(null)
  const [viewing, setViewing] = React.useState<SkuChangeRequest | null>(null)
  const decided = status !== 'PENDING'

  // a notification opens the queue with its request highlighted
  React.useEffect(() => {
    if (highlighted && data.some((request) => request.id === highlighted)) document.querySelector(`[data-request="${highlighted}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlighted, data])

  const approve = async (request: SkuChangeRequest) => {
    try {
      await decide({ id: request.id, outcome: 'approve' }).unwrap()
      success(`Approved. ${request.requestedBy?.name ?? 'The requester'} has been told.`)
    } catch (error) {
      failure(error, 'Could not approve the request')
    }
  }

  const actionsOf = (request: SkuChangeRequest): RowActionItem[] =>
    request.can.decide
      ? [
          { key: 'approve', label: 'Approve', onSelect: () => void approve(request), disabled: deciding },
          { key: 'reject', label: 'Reject', tone: 'danger', onSelect: () => setRejecting(request) },
        ]
      : []

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">SKU Change Requests</h1>
        <p className="text-sm text-text-muted">Requests from Shipping › Orders waiting for your decision</p>
      </div>
      <Tabs items={TABS} activeTab={status} onChange={(id) => router.replace(`${pathname}?status=${id}`, { scroll: false })} />

      <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
        {isLoading ? (
          <div className="flex justify-center p-12">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="p-8 text-center text-sm text-danger-600">Could not load the requests.</p>
        ) : data.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-muted">{decided ? 'Nothing here yet.' : 'No request is waiting for you.'}</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full">
              <thead className="bg-surface">
                <tr className="border-b border-border">
                  <th className={HEAD}>Channel</th>
                  <th className={HEAD}>Order</th>
                  <th className={HEAD}>Current SKU</th>
                  <th className={HEAD}>Requested by</th>
                  <th className={HEAD}>Attachments</th>
                  <th className={HEAD}>Reason</th>
                  {decided && <th className={HEAD}>Decision</th>}
                  <th className={HEAD}>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.map((request) => (
                  <tr key={request.id} data-request={request.id} className={cn('border-b border-border last:border-0 hover:bg-secondary-50', highlighted === request.id && 'bg-warning-50 ring-2 ring-inset ring-warning-400')}>
                    <td className={CELL}>
                      <span className="flex justify-center" title={request.channel}>
                        <ChannelBadge channel={request.channel as PlatformId} />
                      </span>
                    </td>
                    <td className={cn(CELL, 'font-semibold text-text-primary')}>{request.orderId}</td>
                    <td className={CELL}>
                      <span className="inline-flex items-center gap-2 font-mono text-xs">
                        <MarketplaceFlag marketplace={request.market} />
                        {request.fromSku}
                      </span>
                    </td>
                    <td className={CELL}>
                      <span className="block text-xs">{request.requestedBy?.name ?? '—'}</span>
                      <span className="block text-[11px] text-text-muted">{shortDateTime(request.createdAt)}</span>
                    </td>
                    <td className={CELL}>
                      {request.files.length ? (
                        <button type="button" onClick={() => setViewing(request)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                          <Paperclip className="h-3.5 w-3.5" />
                          {request.files.length} {request.files.length === 1 ? 'file' : 'files'}
                        </button>
                      ) : (
                        <span className="text-text-muted">—</span>
                      )}
                    </td>
                    <td className={cn(CELL, 'max-w-[18rem] whitespace-normal break-words text-left text-[13px]')}>{request.reason}</td>
                    {decided && (
                      <td className={cn(CELL, 'max-w-[16rem] whitespace-normal break-words')}>
                        <StatusBadge label={request.status === 'REJECTED' ? 'Rejected' : request.status === 'APPLIED' ? 'SKU changed' : 'Approved'} tone={request.status === 'REJECTED' ? 'danger' : 'success'} />
                        <span className="mt-1 block text-[11px] text-text-muted">
                          {request.decidedBy?.name ?? '—'} · {shortDateTime(request.decidedAt)}
                        </span>
                        {request.decisionNote && <span className="mt-1 block text-xs text-text-secondary">{request.decisionNote}</span>}
                      </td>
                    )}
                    <td className={CELL}>
                      <div className="flex justify-center">{actionsOf(request).length ? <RowActionsMenu label={`request ${request.id}`} items={actionsOf(request)} /> : <span className="text-text-muted">—</span>}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AttachmentsDialog request={viewing} onClose={() => setViewing(null)} />
      <RejectDialog request={rejecting} onClose={() => setRejecting(null)} />
    </div>
  )
}
