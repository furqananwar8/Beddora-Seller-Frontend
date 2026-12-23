'use client'

import React, { useEffect, useState } from 'react'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { usePageSize } from '@/hooks/usePageSize'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { Modal } from '@/design-system/modals'
import { Spinner } from '@/design-system/loaders'
import { useGetProductSamplesQuery } from '@/services/api/samples.api'
import { sampleAmount, sampleDay } from './sampleMeta'

const PAGE_SIZE_SCOPE = 'sample-history'

interface SampleHistoryModalProps {
  /** The SKU whose samples are shown; null keeps the modal closed. */
  product: { id: number; sku: string; name: string } | null
  onClose: () => void
}

/** Every sample of a SKU in its Samples section: the PO, what was paid and when, and when it was added. */
export const SampleHistoryModal: React.FC<SampleHistoryModalProps> = ({ product, onClose }) => {
  const { data = [], isLoading, isError } = useGetProductSamplesQuery(product?.id ?? 0, { skip: !product })
  const pageSize = usePageSize(10, PAGE_SIZE_SCOPE)
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [product?.id])
  const shown = data.slice((page - 1) * pageSize, page * pageSize)
  const units = data.reduce((sum, sample) => sum + sample.units, 0)

  return (
    <Modal isOpen={product !== null} onClose={onClose} title={product ? `Samples · ${product.sku}` : 'Samples'} size="lg">
      {product && <p className="mb-3 text-sm text-text-muted">{product.name} · {units.toLocaleString('en-CA')} {units === 1 ? 'unit' : 'units'} received as samples. They are not part of stock.</p>}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the samples.</p>
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-text-muted">No sample of this SKU has been added yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="min-w-full" wrapperClassName="overflow-visible">
            <TableHeader className="bg-secondary-50 text-xs uppercase tracking-wide text-text-muted">
              <TableRow>
                {['PO', 'Units', 'Type', 'Payment made', 'Request date', 'Added to inventory'].map((label) => (
                  <TableHead key={label} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((sample) => (
                <TableRow key={sample.id} className="border-t border-border text-center">
                  <TableCell className="px-3 py-2 font-semibold">{sample.purchaseOrder?.poNo ?? "Standalone"}</TableCell>
                  <TableCell className="px-3 py-2 tabular-nums">{sample.units.toLocaleString('en-CA')}</TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{sample.isFree ? 'Free' : `Chargeable · ${sampleAmount(sample.currency, sample.amount, false)}`}</TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{sampleDay(sample.paidAt)}</TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{sampleDay(sample.requestedAt)}</TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2">{sampleDay(sample.inventoryAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="border-t border-border bg-secondary-50 text-center font-semibold">
              <TableRow>
                <TableCell className="px-3 py-2 text-left">Total · {data.length.toLocaleString('en-CA')} {data.length === 1 ? 'sample' : 'samples'}</TableCell>
                <TableCell className="px-3 py-2 tabular-nums">{units.toLocaleString('en-CA')}</TableCell>
                <TableCell colSpan={4} />
              </TableRow>
            </TableFooter>
          </Table>
          <PaginationFooter selectablePageSize pageSizeScope={PAGE_SIZE_SCOPE} page={page} pageSize={pageSize} totalItems={data.length} totalPages={Math.ceil(data.length / pageSize)} onPageChange={setPage} itemLabel="samples" />
        </div>
      )}
    </Modal>
  )
}
