'use client'

import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import React, { useMemo, useState } from 'react'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { useAppDispatch } from '@/store/hooks'
import { addNotification } from '@/store/ui.slice'
import { cn } from '@/utils/cn'
import {
  AdjustmentRow,
  BoxDimensions,
  useAdjustQuantityMutation,
  useGetAdjustmentsQuery,
  useUpdateBoxDimensionsMutation,
} from '@/services/api/inventoryAdjustments.api'
import { apiErrorMessage } from '../shipments/useShipments'
import { ADJUSTMENT_ROWS, balanceOf } from './buckets'
import { EditDimensionsModal } from './EditDimensionsModal'
import { AdjustmentHistoryModal } from './AdjustmentHistoryModal'
import { EditQuantityModal } from './EditQuantityModal'
import { AdjustmentAction, RowActions } from './RowActions'

import { usePageSize } from '@/hooks/usePageSize'
const PAGE_SIZE = 20

const n = (value: number) => value.toLocaleString()

const formatBox = (box: BoxDimensions | null) =>
  box
    ? `${box.length} × ${box.width} × ${box.height} ${box.dimensionUnit.toLowerCase()} · ${box.weight} ${box.weightUnit.toLowerCase()} · ${box.unitsPerBox}/box`
    : 'Not set'

const HEAD = 'text-center align-middle'
const CELL = 'text-center align-middle'

type Dialog = { action: AdjustmentAction; rowId: string } | null

export const AdjustmentsScreen: React.FC = () => {
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const dispatch = useAppDispatch()
  const [page, setPage] = useState(1)
  const defaults = useMemo(() => ({ search: '' }), [])
  const filters = useStagedFilters(defaults, () => setPage(1), undefined, { persist: true })
  const pageSize = usePageSize(PAGE_SIZE)
  const { data, isLoading, isFetching, isError } = useGetAdjustmentsQuery({ search: filters.applied.search.trim(), page, limit: pageSize })
  const rows = data?.data ?? []
  const [adjustQuantity, { isLoading: savingQuantity }] = useAdjustQuantityMutation()
  const [updateBox, { isLoading: savingBox }] = useUpdateBoxDimensionsMutation()

  const [dialog, setDialog] = useState<Dialog>(null)
  const [error, setError] = useState<string | null>(null)
  const [allHistory, setAllHistory] = useState(false)
  const target = dialog ? rows.find((r) => r.id === dialog.rowId) ?? null : null

  const open = (row: AdjustmentRow, action: AdjustmentAction) => {
    setError(null)
    setDialog({ action, rowId: row.id })
  }
  const close = () => setDialog(null)
  const notify = (message: string, type: 'success' | 'error' | 'warning') => dispatch(addNotification({ message, type }))

  const saveQuantity = async (row: AdjustmentRow, quantity: number) => {
    try {
      const result = await adjustQuantity({ id: row.id, quantity, expectedOnHand: row.onHand }).unwrap()
      const fbmChanged = result.changedBuckets.includes('FBM')
      notify(
        fbmChanged ? `${row.sku} updated. FBM changed, so push stock from the Planner to refresh channel listings.` : `${row.sku} updated`,
        fbmChanged ? 'warning' : 'success'
      )
      close()
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not update the quantity'))
    }
  }

  const saveBox = async (row: AdjustmentRow, box: BoxDimensions) => {
    try {
      await updateBox({ id: row.id, box }).unwrap()
      notify(`Box dimensions saved for ${row.sku}`, 'success')
      close()
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the box dimensions'))
    }
  }

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex items-start justify-between gap-3 px-1 sm:mb-6">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl text-text-primary">Adjustments</h1>
          <p className="mt-1 text-sm text-text-muted">Correct on-hand quantities and box dimensions for each SKU.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setAllHistory(true)}>
          Adjustment history
        </Button>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-text-primary">Filters</h2>
        <FilterBar pendingCount={filters.changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="adjustments-search">
              <input
                id="adjustments-search"
                type="search"
                value={filters.draft.search}
                onChange={(e) => filters.setDraft('search', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && filters.apply()}
                placeholder="Search SKU, UPC, ASIN or product name"
                className={cn('ds-input ds-input-default rounded-lg', filters.changed.has('search') && 'border-primary-500 ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('overflow-hidden rounded-lg border border-border shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        <div ref={fit.ref} style={fit.style} className="max-h-[calc(100vh-320px)] overflow-auto">
        <Table className="min-w-full" wrapperClassName="overflow-visible">
          <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
            <TableRow>
              <TableHead className={cn(HEAD, "min-w-[320px]")}>Product</TableHead>
              <TableHead className={HEAD}>On hand</TableHead>
              {ADJUSTMENT_ROWS.map(({ bucket, short }) => (
                <TableHead key={bucket} className={HEAD}>
                  {short}
                </TableHead>
              ))}
              <TableHead className={cn(HEAD, "min-w-[260px]")}>Box dimensions</TableHead>
              <TableHead className={cn(HEAD, "w-16")}>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={4 + ADJUSTMENT_ROWS.length}>
                  <div className="flex justify-center py-12">
                    <Spinner />
                  </div>
                </TableCell>
              </TableRow>
            ) : isError || rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4 + ADJUSTMENT_ROWS.length}>
                  <div className={isError ? 'py-12 text-center font-medium text-danger-600' : 'py-12 text-center text-text-muted'}>
                    {isError ? 'Could not load inventory.' : 'No SKUs found.'}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className={CELL}>
                    <div className="flex items-center justify-center gap-1 font-medium text-text-primary">
                      <span>{row.description}</span>
                      <CopyButton value={row.description} label="Product name" />
                    </div>
                    <div className="flex items-center justify-center gap-1 font-mono text-xs text-text-muted">
                      <span>{row.sku}</span>
                      <CopyButton value={row.sku} label="SKU" />
                    </div>
                  </TableCell>
                  <TableCell className={cn(CELL, "font-medium")}>{n(row.onHand)}</TableCell>
                  {ADJUSTMENT_ROWS.map(({ bucket }) => (
                    <TableCell key={bucket} className={CELL}>
                      {n(balanceOf(row.balances, bucket))}
                    </TableCell>
                  ))}
                  <TableCell className={cn(CELL, "text-sm text-text-muted")}>{formatBox(row.boxDimensions)}</TableCell>
                  <TableCell className={CELL}>
                    <RowActions label={row.sku} onSelect={(action) => open(row, action)} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>
        {data && (
          <PaginationFooter selectablePageSize
            page={data.page}
            pageSize={data.limit}
            totalItems={data.totalRecords}
            totalPages={data.totalPages}
            onPageChange={setPage}
            itemLabel="SKUs"
          />
        )}
      </div>

      <EditQuantityModal
        row={dialog?.action === 'quantity' ? target : null}
        saving={savingQuantity}
        error={error}
        onSave={saveQuantity}
        onClose={close}
      />
      <EditDimensionsModal
        row={dialog?.action === 'dimensions' ? target : null}
        saving={savingBox}
        error={error}
        onSave={saveBox}
        onClose={close}
      />
      <AdjustmentHistoryModal isOpen={allHistory} onClose={() => setAllHistory(false)} />
      <AdjustmentHistoryModal isOpen={dialog?.action === 'history'} row={target} onClose={close} />
    </Container>
  )
}
