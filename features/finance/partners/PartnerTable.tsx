'use client'

import { useFitToViewport } from '@/hooks/useFitToViewport'
import React from 'react'
import { useRouter } from 'next/navigation'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { SelectionCheckbox } from '@/components/selection-checkbox/SelectionCheckbox'
import { useFinanceCapabilities } from '../shared/useFinanceCapabilities'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { PartnerListItem } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'
import { toProperName } from '@/utils/format'
import { formatDay } from '../shared/format'
import { countryName } from './countries'
import { partnerTypeLabel } from './partnerSchema'
import { PARTNER_KIND, type PartnerKind } from './partnerKind'

const HEAD = 'text-center align-middle'
const CELL = 'text-center align-middle'

/** `Toronto, ON · Canada`, or whichever parts are known. */
const partnerLocation = ({ city, province, country }: Pick<PartnerListItem, 'city' | 'province' | 'country'>) =>
  [[city, province].filter(Boolean).join(', '), countryName(country)].filter(Boolean).join(' · ')

interface PartnerTableProps {
  rows: PartnerListItem[]
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  onOpen: (id: number) => void
  /** Row checkboxes for bulk actions; omitted for users who cannot delete. */
  selection?: {
    isSelected: (id: number) => boolean
    toggle: (id: number) => void
    toggleAllVisible: () => void
    headerState: 'all' | 'some' | 'none'
  }
  onDelete?: (row: PartnerListItem) => void
  kind?: PartnerKind
}

export const PartnerTable: React.FC<PartnerTableProps> = ({ rows, isLoading, isFetching, isError, onOpen, selection, onDelete, kind = PARTNER_KIND }) => {
  const BASE = kind.base
  const COLUMNS = kind.typed ? 10 : 9
  const fit = useFitToViewport<HTMLDivElement>()
  const router = useRouter()
  const canWrite = useFinanceCapabilities()[kind.writeCapability]
  return (
  <div ref={fit.ref} style={fit.style} className={cn('max-h-[calc(100vh-360px)] overflow-auto', isFetching && 'opacity-70 transition-opacity')}>
    <Table className="min-w-full" wrapperClassName="overflow-visible">
      <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
        <TableRow>
          {selection && (
            <TableHead className={cn(HEAD, 'w-10')}>
              <SelectionCheckbox
                label={`Select all ${kind.plural} on this page`}
                checked={selection.headerState === 'all'}
                indeterminate={selection.headerState === 'some'}
                onChange={selection.toggleAllVisible}
              />
            </TableHead>
          )}
          <TableHead className={HEAD}>ID</TableHead>
          <TableHead className={cn(HEAD, 'min-w-[200px]')}>Name</TableHead>
          {kind.typed && <TableHead className={HEAD}>Type</TableHead>}
          <TableHead className={cn(HEAD, 'min-w-[140px]')}>Contact</TableHead>
          <TableHead className={cn(HEAD, 'min-w-[160px]')}>Location</TableHead>
          <TableHead className={HEAD}>Currency</TableHead>
          <TableHead className={cn(HEAD, 'min-w-[140px]')}>Payment method</TableHead>
          <TableHead className={HEAD}>Last paid</TableHead>
          <TableHead className={HEAD}>Actions</TableHead>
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
                {isError ? `Could not load ${kind.plural}.` : `No ${kind.plural} found.`}
              </div>
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row) => (
            <TableRow
              key={row.id}
              tabIndex={0}
              role="link"
              onClick={() => onOpen(row.id)}
              onKeyDown={(event) => event.key === 'Enter' && onOpen(row.id)}
              className="cursor-pointer hover:bg-secondary-50"
            >
              {selection && (
                <TableCell className={CELL}>
                  <SelectionCheckbox label={`Select ${row.name}`} checked={selection.isSelected(row.id)} onChange={() => selection.toggle(row.id)} />
                </TableCell>
              )}
              <TableCell className={cn(CELL, 'font-mono text-text-muted')}>{row.code}</TableCell>
              <TableCell className={cn(CELL, 'font-medium text-text-primary')}>{toProperName(row.name)}</TableCell>
              {kind.typed && <TableCell className={CELL}>{partnerTypeLabel(row.type)}</TableCell>}
              <TableCell className={CELL}>{row.contactName || '—'}</TableCell>
              <TableCell className={CELL}>{partnerLocation(row) || '—'}</TableCell>
              <TableCell className={CELL}>{row.currency}</TableCell>
              <TableCell className={CELL}>{row.paymentMethod ?? '—'}</TableCell>
              <TableCell className={CELL}>{row.lastPaidAt ? formatDay(row.lastPaidAt) : '—'}</TableCell>
              <TableCell className={CELL}>
                <RowActionsMenu
                  label={row.name}
                  items={[
                    { key: 'update', label: canWrite ? 'Update profile' : 'View profile', onSelect: () => router.push(`${BASE}/${row.id}`) },
                    ...(onDelete ? [{ key: 'delete', label: `Delete ${kind.noun}`, onSelect: () => onDelete(row) }] : []),
                  ]}
                />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  </div>
  )
}
