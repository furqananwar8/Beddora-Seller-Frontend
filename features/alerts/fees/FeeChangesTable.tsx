'use client'

import React from 'react'
import { format, parseISO } from 'date-fns'
import { ChoiceSelect } from '@/components/choice-select/ChoiceSelect'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { Spinner } from '@/design-system/loaders'
import { cn } from '@/utils/cn'
import { FEE_TYPE_META, feeAmount, percent, STATUS_CHOICES, STATUS_META } from './feeMeta'
import type { FeeChangeRow, FeeStatus } from './types'

interface Props {
  rows: FeeChangeRow[]
  isLoading: boolean
  isError: boolean
  filtered: boolean
  /** May change a row's status (PM managers); everyone else sees the status as a label. */
  canManageStatus: boolean
  onOpen: (row: FeeChangeRow) => void
  onStatus: (row: FeeChangeRow, status: FeeStatus) => void
}

const HEAD = 'px-4 py-3 text-center align-middle text-xs font-medium uppercase tracking-wide text-text-muted'
const CELL = 'px-4 py-3 text-center align-middle text-sm'

/** The Fee changes table. A row opens the drawer; the Status select changes the status in place. */
export const FeeChangesTable: React.FC<Props> = ({ rows, isLoading, isError, filtered, canManageStatus, onOpen, onStatus }) => {
  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Spinner size="sm" />
      </div>
    )
  }
  if (isError) return <p className="p-8 text-center text-sm text-danger-600">Could not load the fee changes.</p>
  if (rows.length === 0) return <p className="p-8 text-center text-sm text-text-muted">{filtered ? 'No fee increases match these filters.' : 'No fee increases yet. They appear here when Amazon raises a fee.'}</p>

  return (
    <table className="w-full">
      <thead className="sticky top-0 z-10 bg-surface">
        <tr className="border-b border-border">
          <th className={cn(HEAD, 'text-left')}>SKU / ASIN</th>
          <th className={HEAD}>Market</th>
          <th className={HEAD}>Fee type</th>
          <th className={HEAD}>Old → new / unit</th>
          <th className={HEAD}>Change</th>
          <th className={HEAD}>Increase date</th>
          <th className={HEAD}>Est. monthly impact</th>
          <th className={HEAD}>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} onClick={() => onOpen(row)} className="cursor-pointer border-b border-border last:border-0 hover:bg-secondary-50">
            <td className={cn(CELL, 'text-left')}>
              <button type="button" onClick={() => onOpen(row)} className="block max-w-[16rem] whitespace-normal break-words text-left font-semibold text-text-primary hover:text-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" title={row.productName ?? row.sku}>
                {row.sku}
              </button>
              <span className="block font-mono text-xs text-text-muted">{row.asin}</span>
            </td>
            <td className={CELL}>
              <span className="inline-flex" title={row.countryCode}>
                <MarketplaceFlag marketplace={row.countryCode} />
              </span>
            </td>
            <td className={CELL}>
              <StatusBadge label={FEE_TYPE_META[row.feeType].label} tone={FEE_TYPE_META[row.feeType].tone} />
              <span className="mt-1 block text-xs text-text-muted">{row.reason}</span>
            </td>
            <td className={`${CELL} whitespace-nowrap tabular-nums`}>
              <span className="text-text-muted line-through">{feeAmount(row.oldAmount, row.currency)}</span> → <span className="font-semibold">{feeAmount(row.newAmount, row.currency)}</span>
            </td>
            <td className={`${CELL} whitespace-nowrap font-medium tabular-nums text-danger-700`}>
              +{feeAmount(row.increase, row.currency)}
              {percent(row.increasePct)}
            </td>
            <td className={`${CELL} whitespace-nowrap`}>{format(parseISO(row.effectiveDate), 'MMM d, yyyy')}</td>
            <td className={`${CELL} whitespace-nowrap font-semibold tabular-nums text-danger-700`}>{row.monthlyImpact === null ? <span className="font-normal text-text-muted">—</span> : `-${feeAmount(row.monthlyImpact, row.currency)}/mo`}</td>
            <td className={CELL} onClick={(event) => event.stopPropagation()}>
              {canManageStatus ? (
                <ChoiceSelect variant="cell" title={`Status of ${row.sku}`} value={row.status} options={STATUS_CHOICES} onChange={(status) => onStatus(row, status)} className="mx-auto w-40" />
              ) : (
                <StatusBadge label={STATUS_META[row.status].label} tone={STATUS_META[row.status].tone} />
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
