'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { useAppAbility } from '@/hooks/useAppAbility'
import { useGetManualOrderImportsQuery } from '@/services/api/manualOrders.api'
import { DeleteImportDialog } from './DeleteImportDialog'
import { CUSTOM_ORDERS_HREF, IMPORT_STATUS } from './importStatus'
import type { ImportSummary } from './types'

const PAGE_SIZE = 10

/** Shipping > Custom Orders: every import and the orders it created, with View detail and Delete (which undoes a finished import). */
export const CustomOrdersListScreen: React.FC = () => {
  const router = useRouter()
  const canWrite = useAppAbility().can('write', 'shipping:orders')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = useGetManualOrderImportsQuery({ page, limit: PAGE_SIZE }, { refetchOnMountOrArgChange: true })
  const [deleting, setDeleting] = useState<ImportSummary | null>(null)
  const open = (row: ImportSummary) => router.push(`${CUSTOM_ORDERS_HREF}/${row.id}`)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Custom Orders</h1>
        {canWrite && (
          <Link href={`${CUSTOM_ORDERS_HREF}/new`} className="inline-flex h-9 items-center rounded-lg bg-primary-600 px-4 text-sm font-medium text-text-inverse">
            Import orders
          </Link>
        )}
      </div>
      <p className="text-sm text-text-secondary">Orders created from uploaded documents (packing slips). Each import keeps the orders it created: open it to see them, or delete it to take them back out of Shipping &gt; Orders.</p>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-secondary-50 text-xs text-text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Import</th>
              <th className="px-3 py-2 font-medium">Channel</th>
              <th className="px-3 py-2 font-medium">Files</th>
              <th className="px-3 py-2 font-medium">Orders created</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">By</th>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="w-10 px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-text-muted">
                  Loading…
                </td>
              </tr>
            )}
            {isError && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-danger-700">
                  Could not load the imports.
                </td>
              </tr>
            )}
            {data && data.data.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-text-muted">
                  No imports yet. Use Import orders to upload your first documents.
                </td>
              </tr>
            )}
            {data?.data.map((row) => (
              <tr key={row.id} onClick={() => open(row)} className="cursor-pointer border-t border-border-subtle hover:bg-secondary-50/60">
                <td className="px-3 py-2 font-medium text-text-primary">#{row.id}</td>
                <td className="px-3 py-2">{row.channelLabel}</td>
                <td className="max-w-[260px] truncate px-3 py-2" title={row.fileNames.join(', ')}>
                  {row.fileNames.length === 1 ? row.fileNames[0] : `${row.fileNames.length} files`}
                </td>
                <td className="px-3 py-2">{row.created ?? '—'}</td>
                <td className="px-3 py-2">
                  <StatusBadge label={IMPORT_STATUS[row.status].label} tone={IMPORT_STATUS[row.status].tone} />
                </td>
                <td className="px-3 py-2">{row.createdBy ?? '—'}</td>
                <td className="whitespace-nowrap px-3 py-2">{new Date(row.createdAt).toLocaleString()}</td>
                <td className="px-3 py-2">
                  <RowActionsMenu
                    label={`import #${row.id}`}
                    items={[
                      { key: 'view', label: 'View detail', onSelect: () => open(row) },
                      ...(row.status !== 'DONE' && row.status !== 'FAILED' && canWrite ? [{ key: 'resume', label: 'Continue import', onSelect: () => router.push(`${CUSTOM_ORDERS_HREF}/new`) }] : []),
                      {
                        key: 'delete',
                        label: row.status === 'DONE' ? 'Delete (undo)' : 'Delete',
                        tone: 'danger' as const,
                        disabled: !canWrite || row.status === 'PARSING' || row.status === 'CREATING',
                        disabledReason: row.status === 'PARSING' || row.status === 'CREATING' ? 'Still running' : undefined,
                        onSelect: () => setDeleting(row),
                      },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <PaginationFooter page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="imports" />}

      <DeleteImportDialog item={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}
