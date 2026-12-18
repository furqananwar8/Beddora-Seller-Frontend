'use client'

import React from 'react'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { downloadApiFile } from '@/utils/downloadFile'
import { skuChangeFileUrl, useGetSkuChangesQuery } from '@/services/api/skuChange.api'
import { DrawerDetail as Detail, DrawerDetails, DrawerSection as Section } from '../../shared/SideDrawer'
import { shortDateTime } from '../../shippingMeta'

/** Booking detail: every SKU change made on the booked order (old and new SKU, who asked, who approved, why, the files). Renders nothing when there was none. */
export const SkuChangeCard: React.FC<{ order: { channel: string; market: string; orderId: string } }> = ({ order }) => {
  const { failure } = useApiFeedback()
  const { data = [] } = useGetSkuChangesQuery(`${order.channel}|${order.market}|${order.orderId}`)
  const applied = data.filter((request) => request.status === 'APPLIED')
  if (!applied.length) return null
  return (
    <Section title="SKU change">
      <div className="space-y-4">
        {applied.map((request) => (
          <DrawerDetails key={request.id}>
            <Detail label="Old SKU">
              <span className="font-mono text-xs line-through">{request.fromSku}</span>
            </Detail>
            <Detail label="New SKU">
              <span className="font-mono text-xs">{request.toSku}</span>
            </Detail>
            <Detail label="Requested by">{`${request.requestedBy?.name ?? '—'} · ${shortDateTime(request.createdAt)}`}</Detail>
            <Detail label="Approved by">{`${request.decidedBy?.name ?? '—'} · ${shortDateTime(request.decidedAt)}`}</Detail>
            <Detail label="Reason">{request.reason}</Detail>
            <Detail label="Files">
              {request.files.length === 0
                ? '—'
                : request.files.map((file) => (
                    <button key={file.id} type="button" className="block text-blue-600 hover:underline" onClick={() => void downloadApiFile(skuChangeFileUrl(file.id), file.originalName).catch((error) => failure(error, 'Could not open the file'))}>
                      {file.originalName}
                    </button>
                  ))}
            </Detail>
          </DrawerDetails>
        ))}
      </div>
    </Section>
  )
}
