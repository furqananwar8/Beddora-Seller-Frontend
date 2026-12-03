'use client'

import { formatCbmPerPiece, formatUnitsPerCarton } from '@/utils/cartonMetrics'
import React from 'react'
import { fieldClass } from '@/components/form-field/FormField'
import { CellField } from '@/components/form-field/CellField'
import { NumericInput } from '@/components/form-field/NumericInput'
import type { PackableBatchLines } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { productLabel } from '../shared/ProductPicker'
import { ExpandToggle, ProductSpecs, useExpandedRows } from '../shared/ProductSpecs'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import { formatDimensions } from '../shared/units'
import { useColumnResize } from '@/hooks/useColumnResize'
import { ColumnResizeHandle, PINNED_CELL, PINNED_HEAD, pinnedStyle } from '@/components/column-resize-handle/ColumnResizeHandle'
import { computeLine, EMPTY_LINE, lineKey, type LineValue } from './packingLine'

interface PackingLinesTableProps {
  groups: PackableBatchLines[]
  values: Map<string, LineValue>
  onChange: (key: string, field: keyof LineValue, value: string) => void
  /** Errors from the server, keyed like {@link lineKey}. */
  serverErrors?: Map<string, string>
  readOnly: boolean
  /** Takes a SKU off this list only; its units stay on the PO for another list. Left out, rows cannot be removed. */
  onRemove?: (key: string) => void
  /**
   * The units as first drafted, by {@link lineKey}. Given, the table shows them read-only as "Units" and the editable
   * quantity becomes "Final units" (a list being converted to final, or already final).
   */
  draftedUnits?: Map<string, number>
  /** Final units may exceed what the PO has left (what the supplier really shipped). */
  allowOverAllocation?: boolean
}

const HEAD = 'px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-text-muted'
/**
 * Body cells align to the top and plain values sit in an input-high box ({@link Value}), so a message appearing under
 * one input grows the row downwards instead of re-centering (and so moving) every input on it.
 */
const CELL = 'px-3 py-2 text-center align-middle tabular-nums'
const FOOT_CELL = 'px-3 py-2 text-center align-middle tabular-nums'
const BASE_COLUMNS = 14
const TOGGLE_WIDTH = 40
const qty = (value: number) => value.toLocaleString('en-CA')
const kg = (value: number) => `${value.toLocaleString('en-CA', { maximumFractionDigits: 1 })} kg`

/** A read-only figure, vertically centred on the inputs of its row. */
const Value: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => (
  <div className={cn('flex h-9 items-center justify-center', className)}>{children}</div>
)

const NumberCell: React.FC<{
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
  readOnly: boolean
  hint?: string
  decimal?: boolean
  className?: string
}> = ({ label, value, onChange, error, placeholder, readOnly, hint, decimal, className }) => (
  <CellField error={error} hint={hint}>
    <NumericInput
      decimal={decimal}
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      readOnly={readOnly}
      className={cn(fieldClass(error), 'mx-auto h-9 w-24 py-1 text-right tabular-nums', readOnly && 'bg-secondary-50', className)}
    />
  </CellField>
)

/** SKU lines grouped by batch: batch qty, allocated elsewhere, available, quantity to be shipped (units, then final units once converted), remaining, cartons, carton size, CBM, net and gross weight. */
export const PackingLinesTable: React.FC<PackingLinesTableProps> = ({ groups, values, onChange, serverErrors, readOnly, onRemove, draftedUnits, allowOverAllocation }) => {
  const { isOpen, toggle } = useExpandedRows<string>()
  const skuColumn = useColumnResize({ initial: 220, min: 160, max: 480, storageKey: 'packing-lines-sku-column-width' })
  const batchQtyColumn = useColumnResize({ initial: 100, min: 80, max: 240, storageKey: 'packing-lines-batch-qty-column-width' })
  const batchQtyLeft = TOGGLE_WIDTH + skuColumn.width
  const removable = Boolean(onRemove) && !readOnly
  const columns = BASE_COLUMNS + (draftedUnits ? 1 : 0) + (removable ? 1 : 0)
  const all = groups.flatMap((group) => group.lines.map((line) => ({ key: lineKey(group.batch.id, line.product.id), line, figures: computeLine(line, values.get(lineKey(group.batch.id, line.product.id)), allowOverAllocation) })))
  const total = (pick: (row: (typeof all)[number]) => number) => all.reduce((sum, row) => sum + pick(row), 0)

  return (
    <div className="-mx-4 ds-scroll-x sm:mx-0 sm:rounded-lg sm:border sm:border-border">
      <table className="min-w-full text-sm">
        <thead className="bg-secondary-50">
          <tr>
            <th className={cn(HEAD, PINNED_HEAD)} style={pinnedStyle(0, TOGGLE_WIDTH, true)} aria-label="Expand" />
            <th className={cn(HEAD, PINNED_HEAD)} style={pinnedStyle(TOGGLE_WIDTH, skuColumn.width, true)}>
              SKU / product
              <ColumnResizeHandle resize={skuColumn} column="SKU / product" />
            </th>
            <th className={cn(HEAD, PINNED_HEAD, 'border-r border-r-border')} style={pinnedStyle(batchQtyLeft, batchQtyColumn.width, true)}>
              Batch qty
              <ColumnResizeHandle resize={batchQtyColumn} column="Batch qty" />
            </th>
            <th className={HEAD}>Allocated</th>
            <th className={HEAD}>Available</th>
            {draftedUnits && <th className={HEAD}>Units</th>}
            <th className={HEAD}>{draftedUnits ? 'Final units' : 'Quantity to be shipped'}</th>
            <th className={HEAD}>Remaining</th>
            <th className={HEAD}>Cartons</th>
            <th className={cn(HEAD, 'min-w-[14rem]')}>Carton L × W × H (cm)</th>
            <th className={HEAD}>CBM</th>
            <th className={HEAD}>Units / carton</th>
            <th className={HEAD}>CBM / piece</th>
            <th className={HEAD}>Net wt (kg)</th>
            <th className={HEAD}>Gross wt (kg)</th>
            {removable && <th className="w-10" aria-label="Remove" />}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <React.Fragment key={group.batch.id}>
              <tr className="border-t border-border bg-secondary-50/60">
                <td colSpan={columns} className="px-3 py-2 text-left text-xs text-text-secondary">
                  <span className="font-semibold text-text-primary">{group.batch.label}</span> · {group.purchaseOrder.supplier.name} · PO price{' '}
                  <span className="font-semibold tabular-nums text-text-primary">{group.purchaseOrder.price === null ? 'no rates yet' : formatCurrencyAmount(group.purchaseOrder.currency, group.purchaseOrder.price)}</span>
                </td>
              </tr>
              {group.lines.map((line) => {
                const key = lineKey(group.batch.id, line.product.id)
                const value = values.get(key) ?? EMPTY_LINE
                const figures = computeLine(line, value, allowOverAllocation)
                // Validation is for typing; a saved list shown read-only is displayed as it was saved
                const errors: typeof figures.errors = readOnly ? {} : figures.errors
                const unitsError = errors.units ?? serverErrors?.get(key)
                const rowError = unitsError || errors.cartons || errors.carton || errors.net || errors.gross
                const expanded = isOpen(key)
                return (
                  <React.Fragment key={key}>
                    <tr className={cn('border-t border-border', rowError && 'bg-danger-50/40')}>
                      <td className={cn(CELL, PINNED_CELL)} style={pinnedStyle(0, TOGGLE_WIDTH)}>
                        <Value>
                          <ExpandToggle expanded={expanded} onToggle={() => toggle(key)} />
                        </Value>
                      </td>
                      <td className={cn(CELL, PINNED_CELL, 'text-left')} style={pinnedStyle(TOGGLE_WIDTH, skuColumn.width)}>
                        <p className="font-mono text-xs font-semibold text-text-primary">{line.product.ref}</p>
                        <p className="text-xs text-text-secondary">{productLabel(line.product)}</p>
                        {line.product.color && <p className="text-xs text-text-muted">{line.product.color}</p>}
                      </td>
                      <td className={cn(CELL, PINNED_CELL, 'border-r border-r-border')} style={pinnedStyle(batchQtyLeft, batchQtyColumn.width)}>
                        <Value>{qty(line.poQty)}</Value>
                      </td>
                      <td className={cn(CELL, 'text-text-muted')}>
                        <Value>{qty(line.allocated)}</Value>
                      </td>
                      <td className={CELL}>
                        <Value>{qty(line.available)}</Value>
                      </td>
                      {draftedUnits && (
                        <td className={CELL}>
                          <Value>{qty(draftedUnits.get(key) ?? 0)}</Value>
                        </td>
                      )}
                      <td className={CELL}>
                        <NumberCell
                          label={`${draftedUnits ? 'Final quantity' : 'Quantity'} of ${line.product.ref} to be shipped`}
                          value={value.units}
                          onChange={(next) => onChange(key, 'units', next)}
                          error={unitsError}
                          readOnly={readOnly}
                          hint={!readOnly && !allowOverAllocation && figures.units !== line.available ? `max ${qty(line.available)}` : undefined}
                        />
                      </td>
                      <td className={cn(CELL, 'font-medium', figures.remaining < 0 ? 'text-danger-600' : figures.remaining > 0 ? 'text-warning-700' : 'text-success-700')}>
                        <Value>{qty(figures.remaining)}</Value>
                      </td>
                      <td className={CELL}>
                        <NumberCell label={`Cartons of ${line.product.ref}`} value={value.cartons} onChange={(next) => onChange(key, 'cartons', next)} error={errors.cartons} readOnly={readOnly} />
                      </td>
                      <td className={CELL}>
                        <CellField error={errors.carton}>
                          <div className="flex items-center justify-center gap-1">
                          {(
                            [
                              ['cartonL', 'Length'],
                              ['cartonW', 'Width'],
                              ['cartonH', 'Height'],
                            ] as const
                          ).map(([field, name], index) => (
                            <React.Fragment key={field}>
                              {index > 0 && <span className="text-text-muted" aria-hidden>×</span>}
                              <NumericInput
                                decimal
                                aria-label={`Carton ${name.toLowerCase()} of ${line.product.ref} in cm`}
                                value={value[field]}
                                readOnly={readOnly}
                                onChange={(event) => onChange(key, field, event.target.value)}
                                className={cn(fieldClass(errors.carton), 'h-9 w-16 px-2 py-1 text-right tabular-nums', readOnly && 'bg-secondary-50')}
                              />
                            </React.Fragment>
                          ))}
                          </div>
                        </CellField>
                      </td>
                      <td className={cn(CELL, 'font-mono text-xs')}>
                        <Value>{figures.cbm.toFixed(2)}</Value>
                      </td>
                      <td className={cn(CELL, 'tabular-nums')}>
                        <Value>{formatUnitsPerCarton(figures.unitsPerCarton)}</Value>
                      </td>
                      <td className={cn(CELL, 'font-mono text-xs')}>
                        <Value>{formatCbmPerPiece(figures.cbmPerPiece)}</Value>
                      </td>
                      <td className={CELL}>
                        <NumberCell
                          decimal
                          label={`Net weight of ${line.product.ref} in kg`}
                          value={value.net}
                          onChange={(next) => onChange(key, 'net', next)}
                          error={errors.net}
                          placeholder={String(figures.productNet)}
                          readOnly={readOnly}
                          hint={!readOnly && line.product.weightKg === null && !value.net.trim() ? 'No weight on product' : undefined}
                        />
                      </td>
                      <td className={CELL}>
                        <NumberCell
                          decimal
                          label={`Gross weight of ${line.product.ref} in kg`}
                          value={value.gross}
                          onChange={(next) => onChange(key, 'gross', next)}
                          error={errors.gross}
                          placeholder={String(figures.net)}
                          readOnly={readOnly}
                        />
                      </td>
                      {removable && (
                        <td className={CELL}>
                          <Value>
                            <button
                              type="button"
                              onClick={() => onRemove?.(key)}
                              title={`Remove ${line.product.ref} from this list (its units stay in ${group.batch.label})`}
                              aria-label={`Remove ${line.product.ref} from this list`}
                              className="rounded p-1 text-text-muted hover:bg-danger-50 hover:text-danger-600"
                            >
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </Value>
                        </td>
                      )}
                    </tr>
                    {expanded && (
                      <tr className="bg-secondary-50/60">
                        <td />
                        <td colSpan={columns - 1} className="px-3 pb-4 pt-2 text-left">
                          <ProductSpecs product={line.product} />
                          <p className="mt-2 text-xs text-text-muted">
                            Default dimensions on the product: {formatDimensions(line.product.lengthCm, line.product.widthCm, line.product.heightCm, line.product.dimensionUnit)}. Read-only here; change them on the product.
                          </p>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </React.Fragment>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-secondary-50 font-semibold">
            <td className="bg-secondary-50" style={pinnedStyle(0, TOGGLE_WIDTH)} />
            <td className={cn(FOOT_CELL, 'bg-secondary-50 text-left')} style={pinnedStyle(TOGGLE_WIDTH, skuColumn.width)}>
              Total · {groups.length} {groups.length === 1 ? 'batch' : 'batches'} · {all.length} {all.length === 1 ? 'SKU' : 'SKUs'}
            </td>
            <td className={cn(FOOT_CELL, 'border-r border-r-border bg-secondary-50')} style={pinnedStyle(batchQtyLeft, batchQtyColumn.width)}>{qty(total((row) => row.line.poQty))}</td>
            <td className={FOOT_CELL}>{qty(total((row) => row.line.allocated))}</td>
            <td className={FOOT_CELL}>{qty(total((row) => row.line.available))}</td>
            {draftedUnits && <td className={FOOT_CELL}>{qty(all.reduce((sum, row) => sum + (draftedUnits.get(row.key) ?? 0), 0))}</td>}
            <td className={FOOT_CELL}>{qty(total((row) => row.figures.units))}</td>
            <td className={FOOT_CELL}>{qty(total((row) => row.figures.remaining))}</td>
            <td className={FOOT_CELL}>{qty(total((row) => row.figures.cartons))}</td>
            <td />
            <td className={cn(FOOT_CELL, 'font-mono text-xs')}>{total((row) => row.figures.cbm).toFixed(2)}</td>
            <td />
            <td />
            <td className={cn(FOOT_CELL, 'whitespace-nowrap')}>{kg(total((row) => row.figures.net))}</td>
            <td className={cn(FOOT_CELL, 'whitespace-nowrap')}>{kg(total((row) => row.figures.gross))}</td>
            {removable && <td />}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
