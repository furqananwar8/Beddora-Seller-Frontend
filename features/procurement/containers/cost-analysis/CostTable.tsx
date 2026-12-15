'use client'

import React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { ColumnResizeHandle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { useFrozenColumns } from '@/hooks/useFrozenColumns'
import type { CostTotals } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import type { CostColumn } from './costColumns'

interface CostTableProps<Row> {
  columns: CostColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row) => React.Key
  totals: CostTotals
}

/** Cells stay on one line (the table scrolls sideways) unless the column says it wraps. */
const wrapOf = (column: Pick<CostColumn, 'wrap'>) => (column.wrap ? 'min-w-[14rem] whitespace-normal' : 'whitespace-nowrap')
const alignOf = (column: Pick<CostColumn, 'align'>) => (column.align === 'left' ? 'text-left' : column.align === 'center' ? 'text-center' : 'text-right')

/** The first two columns (SKU and Brand) stay put while the rest scrolls; the grip on the second resizes both together. */
const FROZEN_WIDTHS = [230, 130]
/** The header row is light grey; a pinned header would otherwise turn white. */
const PINNED_HEAD_BG = '!bg-secondary-50'

/** A cost table driven by its columns: a row per item, and each column's footer read off the totals. */
export function CostTable<Row>({ columns, rows, rowKey, totals }: CostTableProps<Row>) {
  const { frozen, resize } = useFrozenColumns(FROZEN_WIDTHS, 'cost-table-frozen-width')
  const pinned = (index: number) => index < FROZEN_WIDTHS.length
  return (
    // Scrolls both ways inside a height limit, so the sticky header row stays in view on a long SKU list
    <div className="max-h-[max(20rem,calc(100vh-18rem))] overflow-auto">
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            {columns.map((column, index) => (
              <TableHead
                key={column.key}
                style={pinned(index) ? frozen.head(index).style : undefined}
                className={cn('whitespace-nowrap align-middle', alignOf(column), pinned(index) && [frozen.head(index).className, PINNED_HEAD_BG])}
              >
                {column.source && <span className="block text-[10px] font-normal uppercase tracking-wide text-text-muted">{column.source}</span>}
                {column.header}
                {index === FROZEN_WIDTHS.length - 1 && <ColumnResizeHandle resize={resize} column="frozen columns" prominent />}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={rowKey(row)}>
              {columns.map((column, index) => (
                <TableCell
                  key={column.key}
                  style={pinned(index) ? frozen.cell(index).style : undefined}
                  className={cn(wrapOf(column), 'align-middle tabular-nums', alignOf(column), pinned(index) && frozen.cell(index).className)}
                >
                  {column.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        <tfoot className="border-t-2 border-border bg-secondary-50 font-semibold">
          <TableRow>
            {columns.map((column, index) => (
              <TableCell
                key={column.key}
                style={pinned(index) ? frozen.cell(index).style : undefined}
                className={cn(wrapOf(column), 'align-middle tabular-nums', alignOf(column), pinned(index) && [frozen.cell(index).className, '!bg-secondary-50'])}
              >
                {column.footer?.(totals)}
              </TableCell>
            ))}
          </TableRow>
        </tfoot>
      </Table>
    </div>
  )
}
