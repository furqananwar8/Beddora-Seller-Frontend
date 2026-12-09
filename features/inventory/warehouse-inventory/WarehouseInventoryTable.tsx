'use client'

import { useScrollbarBelowHeader } from '@/hooks/useFitToViewport'
import React from 'react'
import { Table, TABLE_STATUS_VIEWPORT, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow } from '@/design-system/tables'
import type { WarehouseEntryKind, WarehouseInventoryReport, WarehouseInventoryRow } from '@/services/api/warehouseInventory.api'
import { cn } from '@/utils/cn'
import { useColumnResize } from '@/hooks/useColumnResize'
import { ColumnResizeHandle, columnWidthStyle, fillRemainingWidth } from '@/components/column-resize-handle/ColumnResizeHandle'
import { PlatformBadge } from '@/features/procurement/shared/platformMeta'
import { CopyButton } from '@/components/copy-button/CopyButton'
import { FIGURE_COLUMNS, FigureColumn, headerGroups, PLACE_TONE, TONE_CLASSES } from './warehouseInventoryFilters'

/** The colour classes of a column's place (our warehouse, 3PL, platform); none for the ungrouped columns. */
const toneOf = (group: string | undefined) => (group && PLACE_TONE[group] ? TONE_CLASSES[PLACE_TONE[group]] : null)

/** Every body cell is centred both ways. */
const CELL = 'text-center align-middle'
const NUM = cn(CELL, 'whitespace-nowrap tabular-nums')
/** The SKU column stays in view while the figures scroll sideways (globals.css layers sticky cells). */
const STICKY = 'sticky left-0 bg-surface'
const IDENTITY_COLUMNS = 4

/** Header cells of the first row over the figure columns: a group's heading, or an ungrouped column's own header over both rows. */
const TOP_HEADERS = (() => {
  let offset = 0
  return headerGroups(FIGURE_COLUMNS).map((group) => {
    const column = FIGURE_COLUMNS[offset]
    offset += group.span
    return { ...group, column }
  })
})()
const GROUPED_COLUMNS = FIGURE_COLUMNS.filter((column) => column.group)
const LAST_COLUMN_KEY = FIGURE_COLUMNS[FIGURE_COLUMNS.length - 1].key

const figure = (column: FigureColumn, row: WarehouseInventoryRow) => {
  const value = column.value(row)
  if (value === null) return <span className="text-text-muted">—</span>
  return column.money ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : value.toLocaleString()
}

interface WarehouseInventoryTableProps {
  report: WarehouseInventoryReport | undefined
  isLoading: boolean
  isError: boolean
  /** Opens a SKU's sample history (the Samples column's count). */
  onOpenSamples?: (product: WarehouseInventoryRow['product']) => void
  /** Opens the entries behind a SKU's Units (Our Warehouse), Return or Damaged count. */
  onOpenEntries?: (product: WarehouseInventoryRow['product'], kind: WarehouseEntryKind) => void
}

/** One row per internal SKU: its stock in every place, what is on its way, and the pipeline at landed cost. */
export const WarehouseInventoryTable: React.FC<WarehouseInventoryTableProps> = ({ report, isLoading, isError, onOpenSamples, onOpenEntries }) => {
  const scroll = useScrollbarBelowHeader<HTMLDivElement>()
  // The frozen SKU column: drag the handle on its right edge to widen or narrow it
  const skuColumn = useColumnResize({ initial: 224, min: 160, max: 560, storageKey: 'warehouse-inventory-sku-column-width' })
  const skuStyle = columnWidthStyle(skuColumn.width)
  const columns = IDENTITY_COLUMNS + FIGURE_COLUMNS.length
  const untracked = (column: FigureColumn) => Boolean(column.source && report && !report.tracked[column.source])

  return (
    <div className="overflow-hidden rounded-lg border border-border shadow-sm">
      {/* At most a screen tall: the header, the SKU column and the page stay in view however it is scrolled */}
      <div ref={scroll.ref} style={scroll.style} className={cn('max-h-[calc(100vh-7rem)] overflow-auto', TABLE_STATUS_VIEWPORT)}>
        <Table className="min-w-full" wrapperClassName="overflow-visible">
          <TableHeader className="sticky top-0 z-30 bg-surface shadow-sm">
            <TableRow>
              <TableHead colSpan={IDENTITY_COLUMNS} className={cn(STICKY, 'sticky-corner')} />
              {TOP_HEADERS.map(({ label, span, column }) =>
                label ? (
                  <TableHead key={label} colSpan={span} className={cn('border-b border-border text-center', toneOf(label)?.header)}>
                    {label}
                  </TableHead>
                ) : (
                  <TableHead key={column.key} rowSpan={2} className="min-w-[6.5rem] whitespace-nowrap text-center align-middle" style={column.key === LAST_COLUMN_KEY ? fillRemainingWidth : undefined}>
                    {column.label}
                  </TableHead>
                )
              )}
            </TableRow>
            <TableRow>
              {/* sticky-corner (globals.css) lifts it above the other header cells, which slide under it */}
              <TableHead className={cn(STICKY, 'sticky-corner text-center')} style={skuStyle}>
                SKU
                <ColumnResizeHandle resize={skuColumn} column="SKU" prominent />
              </TableHead>
              <TableHead className="min-w-[8rem] text-center">ASIN</TableHead>
              <TableHead className="min-w-[8rem] text-center">UPC</TableHead>
              <TableHead className="min-w-[7rem] text-center">Brand</TableHead>
              {GROUPED_COLUMNS.map((column) => (
                <TableHead key={column.key} className={cn('min-w-[6.5rem] whitespace-nowrap text-center', toneOf(column.group)?.header)} style={column.key === LAST_COLUMN_KEY ? fillRemainingWidth : undefined} title={untracked(column) ? 'Not tracked yet' : undefined}>
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableStatusRow colSpan={columns} loading />
            ) : isError ? (
              <TableStatusRow colSpan={columns} tone="danger">Could not load the warehouse inventory.</TableStatusRow>
            ) : !report || report.data.length === 0 ? (
              <TableStatusRow colSpan={columns}>No SKU matches these filters.</TableStatusRow>
            ) : (
              report.data.map((row) => (
                <TableRow key={row.product.id}>
                  <TableCell className={cn(STICKY, 'text-left align-middle')} style={skuStyle}>
                    {/* w-0 + min-w-full: fills the cell without its single-line SKU counting toward how narrow the column can get */}
                    <div className="w-0 min-w-full overflow-hidden">
                      <div className="flex items-center gap-1">
                        <span className="truncate font-semibold text-text-primary" title={row.product.sku}>{row.product.sku}</span>
                        <CopyButton value={row.product.sku} label="SKU" />
                      </div>
                      <div className="line-clamp-2 break-words text-xs text-text-muted">{row.product.name}</div>
                    </div>
                  </TableCell>
                  <TableCell className={CELL}>{row.asins.length ? row.asins.map((asin) => <div key={asin}>{asin}</div>) : <span className="text-text-muted">—</span>}</TableCell>
                  <TableCell className={cn(CELL, 'whitespace-nowrap')}>{row.product.upc ?? <span className="text-text-muted">—</span>}</TableCell>
                  <TableCell className={CELL}>
                    <PlatformBadge platform={row.product.platform} />
                  </TableCell>
                  {FIGURE_COLUMNS.map((column) => (
                    <TableCell key={column.key} className={cn(NUM, column.strong && 'font-semibold', toneOf(column.group)?.cell)}>
                      {column.opensSamples && onOpenSamples && row.samples > 0 ? (
                        <button type="button" className="font-semibold text-primary-600 hover:underline" onClick={() => onOpenSamples(row.product)}>
                          {row.samples.toLocaleString()}
                        </button>
                      ) : onOpenEntries && column.history && (column.value(row) ?? 0) > 0 ? (
                        <button type="button" className="font-semibold text-primary-600 hover:underline" onClick={() => onOpenEntries(row.product, column.history!)}>
                          {figure(column, row)}
                        </button>
                      ) : (
                        figure(column, row)
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
