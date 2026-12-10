'use client'

import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import React from 'react'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { CONTAINER_ROUTES } from '@/features/procurement/containers/routes'
import type { WarehouseEntry, WarehouseEntryTotals } from '@/services/api/warehouseInventory.api'

const WHEN = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
const n = (value: number) => value.toLocaleString('en-CA')
const rate = (short: number, expected: number) => (expected > 0 ? `${((short / expected) * 100).toFixed(1)}%` : '—')

const HEADINGS = ['Received', 'Container', 'Packaging list', 'PO', 'Expected (PL)', 'Received', 'Damaged', 'Short', '% short']

/** The short history: one row per signed receipt line that came up short. Expected is the packaging list's final units, not the PO quantity. */
export const WarehouseShortTable: React.FC<{ entries: WarehouseEntry[]; totals: WarehouseEntryTotals; totalEntries: number }> = ({ entries, totals, totalEntries }) => (
  <div className="overflow-x-auto rounded-lg border border-border">
    <Table className="min-w-full" wrapperClassName="overflow-visible">
      <TableHeader className="bg-secondary-50 text-xs uppercase tracking-wide text-text-muted">
        <TableRow>
          {HEADINGS.map((heading, index) => (
            <TableHead key={heading + index} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
              {heading}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map(({ id, at, ref, record, units, short }) =>
          short ? (
            <TableRow key={id} className="border-t border-border text-center">
              <TableCell className="whitespace-nowrap px-3 py-2">{WHEN(at)}</TableCell>
              <TableCell className="px-3 py-2 font-mono text-xs">{ref && record ? <NewTabLink href={CONTAINER_ROUTES.detail(record.id)} title="Open this container in a new tab">{ref}</NewTabLink> : '—'}</TableCell>
              <TableCell className="px-3 py-2 font-mono text-xs">
                <NewTabLink href={`/dashboard/procurement/packaging-lists/${short.packagingList.id}`} title="Open this packaging list in a new tab">{short.packagingList.label}</NewTabLink>
              </TableCell>
              <TableCell className="px-3 py-2 font-mono text-xs">
                <NewTabLink href={`/dashboard/procurement/purchase-orders/${short.purchaseOrder.id}`} title="Open this purchase order in a new tab">{short.purchaseOrder.label}</NewTabLink>
              </TableCell>
              <TableCell className="px-3 py-2 tabular-nums">{n(short.expected)}</TableCell>
              <TableCell className="px-3 py-2 tabular-nums">{n(short.received)}</TableCell>
              <TableCell className="px-3 py-2 tabular-nums">{n(short.damaged)}</TableCell>
              <TableCell className="px-3 py-2 font-semibold tabular-nums text-danger-600">{n(units)}</TableCell>
              <TableCell className="px-3 py-2 tabular-nums">{rate(units, short.expected)}</TableCell>
            </TableRow>
          ) : null
        )}
      </TableBody>
      <TableFooter className="border-t border-border bg-secondary-50 text-center font-semibold">
        <TableRow>
          <TableCell className="px-3 py-2 text-left" colSpan={4}>Total · {n(totalEntries)} short {totalEntries === 1 ? 'entry' : 'entries'}</TableCell>
          <TableCell className="px-3 py-2 tabular-nums">{n(totals.expected ?? 0)}</TableCell>
          <TableCell className="px-3 py-2 tabular-nums">{n(totals.received ?? 0)}</TableCell>
          <TableCell className="px-3 py-2 tabular-nums">{n(totals.damaged ?? 0)}</TableCell>
          <TableCell className="px-3 py-2 tabular-nums text-danger-600">{n(totals.units)}</TableCell>
          <TableCell className="px-3 py-2 tabular-nums">{rate(totals.units, totals.expected ?? 0)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  </div>
)
