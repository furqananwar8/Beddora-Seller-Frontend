'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Button } from '@/design-system/buttons'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useGetManualOrderImportQuery } from '@/services/api/manualOrders.api'
import { DeleteImportDialog } from './DeleteImportDialog'
import { ImportReview } from './ImportReview'
import { CUSTOM_ORDERS_HREF, IMPORT_STATUS } from './importStatus'

/** One import: what was uploaded, the result, and every order with the SKU mapping it was created with. */
export const CustomOrderDetailScreen: React.FC<{ id: number }> = ({ id }) => {
  const router = useRouter()
  const canWrite = useAppAbility().can('write', 'shipping:orders')
  const { data, isLoading, isError } = useGetManualOrderImportQuery(id, { refetchOnMountOrArgChange: true })
  const [deleting, setDeleting] = useState(false)

  if (isLoading) return <p className="text-sm text-text-muted">Loading…</p>
  if (isError || !data) return <p className="text-sm text-danger-700">This import was not found. It may have been deleted.</p>

  const status = IMPORT_STATUS[data.status]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Import #{data.id}</h1>
          <StatusBadge label={status.label} tone={status.tone} />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => router.push(CUSTOM_ORDERS_HREF)}>
            Back to Custom Orders
          </Button>
          {(data.status === 'NEEDS_MAPPING' || data.status === 'REVIEW' || data.status === 'PARSING' || data.status === 'CREATING') && (
            <Link href={`${CUSTOM_ORDERS_HREF}/new`} className="inline-flex h-9 items-center rounded-lg bg-primary-600 px-4 text-sm font-medium text-text-inverse">
              Continue import
            </Link>
          )}
          <Button type="button" variant="danger" disabled={!canWrite || data.status === 'PARSING' || data.status === 'CREATING'} onClick={() => setDeleting(true)}>
            {data.status === 'DONE' ? 'Delete (undo)' : 'Delete'}
          </Button>
        </div>
      </div>

      <section className="rounded-lg border border-border bg-surface p-4 text-sm text-text-secondary">
        <dl className="grid gap-3 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-text-muted">Channel</dt>
            <dd className="font-medium text-text-primary">{data.channel}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Files</dt>
            <dd className="font-medium text-text-primary">{data.files.map((file) => file.name).join(', ')}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Orders created</dt>
            <dd className="font-medium text-text-primary">{data.result ? `${data.result.created} (${data.result.skipped} left out)` : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Date</dt>
            <dd className="font-medium text-text-primary">{new Date(data.createdAt).toLocaleString()}</dd>
          </div>
        </dl>
        {data.error && <p role="alert" className="mt-3 text-danger-700">{data.error}</p>}
      </section>

      <ImportReview orders={data.orders} />

      <DeleteImportDialog item={deleting ? { id: data.id, status: data.status, created: data.result?.created ?? null } : null} onClose={() => setDeleting(false)} onDeleted={() => router.push(CUSTOM_ORDERS_HREF)} />
    </div>
  )
}
