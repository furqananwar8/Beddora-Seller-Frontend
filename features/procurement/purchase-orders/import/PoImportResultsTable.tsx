'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Badge } from '@/design-system/badges'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { useGetPoImportRowsQuery, type PoImport, type PoImportRowStatus } from '@/services/api/procurement.api'

const PAGE_SIZE = 10
type Filter = PoImportRowStatus | 'ALL'

const BADGE: Record<PoImportRowStatus, { variant: 'success' | 'primary' | 'warning' | 'error'; label: string }> = {
  CREATED: { variant: 'success', label: 'Created' },
  UPDATED: { variant: 'primary', label: 'Updated' },
  SKIPPED: { variant: 'warning', label: 'Skipped' },
  FAILED: { variant: 'error', label: 'Failed' },
}

/** What became of each PO of a finished import, with the reason for the ones that were not written. */
export const PoImportResultsTable: React.FC<{ item: PoImport }> = ({ item }) => {
  const [status, setStatus] = useState<Filter>(item.failedOrders > 0 ? 'FAILED' : 'ALL')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError } = useGetPoImportRowsQuery({ importId: item.id, status: status === 'ALL' ? undefined : status, page, limit: PAGE_SIZE })

  return (
    <section className="space-y-3">
      <SegmentedToggle<Filter>
        ariaLabel="Import results"
        value={status}
        onChange={(next) => {
          setStatus(next)
          setPage(1)
        }}
        options={[
          { value: 'ALL', label: `All (${item.totalOrders})` },
          { value: 'CREATED', label: `Created (${item.createdOrders})` },
          { value: 'UPDATED', label: `Updated (${item.updatedOrders})` },
          { value: 'SKIPPED', label: `Skipped (${item.skippedOrders})` },
          { value: 'FAILED', label: `Failed (${item.failedOrders})` },
        ]}
      />
      <div className="overflow-hidden rounded-lg border border-border">
        <div className={`max-h-72 overflow-auto ${TABLE_STATUS_VIEWPORT}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Row</TableHead>
                <TableHead>PO reference</TableHead>
                <TableHead>Result</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || isError || !data?.data.length ? (
                <TableStatusRow colSpan={4} loading={isLoading} tone={isError ? 'danger' : 'muted'}>
                  {isError ? 'Could not load the results' : 'Nothing to show here.'}
                </TableStatusRow>
              ) : (
                data.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.rowNumber}</TableCell>
                    <TableCell className="font-medium text-text-primary">{row.reference}</TableCell>
                    <TableCell>
                      <Badge variant={BADGE[row.status].variant} size="sm">
                        {BADGE[row.status].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {row.error ? <span className={row.status === 'FAILED' ? 'text-danger-700' : 'text-text-secondary'}>{row.error}</span> : null}
                      {row.purchaseOrderId && row.status !== 'FAILED' && (
                        <Link href={`/dashboard/procurement/purchase-orders/${row.purchaseOrderId}`} className="text-sm text-primary-600 hover:underline">
                          Open
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {data && <PaginationFooter page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="purchase orders" />}
      </div>
    </section>
  )
}
