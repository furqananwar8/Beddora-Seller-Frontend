'use client'

import React from 'react'
import { RowActionsMenu, type RowActionItem } from '@/components/row-actions-menu/RowActionsMenu'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { DispatchListItem } from '@/services/api/stockDispatch.api'
import { cn } from '@/utils/cn'
import { formatCalendarDay } from '@/utils/format'
import { DISPATCH_STATUS_META, DISPATCH_TYPE_LABEL } from './dispatchMeta'
import { money } from './dispatchSchema'

const CELL = 'text-center align-middle'
const COLUMNS = 11
const SHIPPED_REASON = 'Shipped dispatches cannot be edited.'

interface DispatchTableProps {
  rows: DispatchListItem[]
  isLoading: boolean
  isError: boolean
  filtered: boolean
  canWrite: boolean
  onOpen: (row: DispatchListItem) => void
  onDelete: (row: DispatchListItem) => void
}

/** View for everyone; Edit and Delete for writers, disabled with the reason once the dispatch is shipped. */
function actionsFor(row: DispatchListItem, { canWrite, onOpen, onDelete }: Pick<DispatchTableProps, 'canWrite' | 'onOpen' | 'onDelete'>): RowActionItem[] {
  const locked = !row.isEditable
  const items: RowActionItem[] = [{ key: 'view', label: 'View dispatch', onSelect: () => onOpen(row) }]
  if (canWrite) {
    items.push(
      { key: 'edit', label: 'Edit dispatch', disabled: locked, disabledReason: SHIPPED_REASON, onSelect: () => onOpen(row) },
      { key: 'delete', label: 'Delete dispatch', tone: 'danger', disabled: locked, disabledReason: SHIPPED_REASON, onSelect: () => onDelete(row) }
    )
  }
  return items
}

export const DispatchTable: React.FC<DispatchTableProps> = ({ rows, isLoading, isError, filtered, ...actions }) => (
  <Table className="min-w-full" wrapperClassName="overflow-visible">
    <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
      <TableRow>
        <TableHead className={CELL}>Dispatch #</TableHead>
        <TableHead className={cn(CELL, 'min-w-[160px]')}>Type</TableHead>
        <TableHead className={CELL}>Dispatch date</TableHead>
        <TableHead className={cn(CELL, 'min-w-[160px]')}>Customer</TableHead>
        <TableHead className={cn(CELL, 'min-w-[140px]')}>Warehouse</TableHead>
        <TableHead className={CELL}>PO reference</TableHead>
        <TableHead className={CELL}>SKUs</TableHead>
        <TableHead className={CELL}>Quantity</TableHead>
        <TableHead className={CELL}>Total cost</TableHead>
        <TableHead className={CELL}>Status</TableHead>
        <TableHead className={CELL}>Actions</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {isLoading ? (
        <TableRow>
          <TableCell colSpan={COLUMNS}>
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          </TableCell>
        </TableRow>
      ) : isError || rows.length === 0 ? (
        <TableRow>
          <TableCell colSpan={COLUMNS}>
            <div className={isError ? 'py-12 text-center font-medium text-danger-600' : 'py-12 text-center text-text-muted'}>
              {isError ? 'Could not load dispatches.' : filtered ? 'No dispatches match these filters.' : 'No dispatches yet.'}
            </div>
          </TableCell>
        </TableRow>
      ) : (
        rows.map((row) => (
          <TableRow key={row.id} className="hover:bg-secondary-50">
            <TableCell className={cn(CELL, 'whitespace-nowrap font-semibold text-text-primary')}>{row.ref}</TableCell>
            <TableCell className={CELL}>{DISPATCH_TYPE_LABEL[row.type]}</TableCell>
            <TableCell className={cn(CELL, 'whitespace-nowrap')}>{formatCalendarDay(row.dispatchDate)}</TableCell>
            <TableCell className={cn(CELL, 'font-medium text-text-primary')}>{row.customer.name}</TableCell>
            <TableCell className={CELL}>{row.warehouse.name}</TableCell>
            <TableCell className={cn(CELL, 'font-mono text-xs')}>{row.poReference || '—'}</TableCell>
            <TableCell className={CELL}>{row.skuCount}</TableCell>
            <TableCell className={cn(CELL, 'tabular-nums')}>{row.totalQuantity.toLocaleString('en-CA')}</TableCell>
            <TableCell className={cn(CELL, 'whitespace-nowrap font-medium tabular-nums')}>
              {row.currency} {money(row.totalCost)}
            </TableCell>
            <TableCell className={CELL}>
              <StatusBadge label={DISPATCH_STATUS_META[row.status].label} tone={DISPATCH_STATUS_META[row.status].tone} />
            </TableCell>
            <TableCell className={CELL}>
              <RowActionsMenu label={row.ref} items={actionsFor(row, actions)} />
            </TableCell>
          </TableRow>
        ))
      )}
    </TableBody>
  </Table>
)
