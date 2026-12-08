'use client'

import React from 'react'
import { GripVertical } from 'lucide-react'
import type { useColumnResize } from '@/hooks/useColumnResize'
import { cn } from '@/utils/cn'

interface ColumnResizeHandleProps {
  /** What `useColumnResize` returned for this column. */
  resize: ReturnType<typeof useColumnResize>
  /** Which column it resizes, for screen readers ("SKU"). */
  column: string
  /** Always-visible grip, for a handle users would not otherwise find. */
  prominent?: boolean
}

/**
 * The drag handle on a header cell's right edge. The cell must be positioned (a sticky header already is). Drag it,
 * press Left / Right when focused, or double-click to put the column back to its starting width.
 */
export const ColumnResizeHandle: React.FC<ColumnResizeHandleProps> = ({ resize, column, prominent }) => (
  <span
    {...resize.handleProps}
    aria-label={`Resize the ${column} column`}
    title="Drag to resize"
    className={cn(
      'absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none select-none after:absolute after:right-0 after:top-1/4 after:h-1/2 after:w-0.5 after:rounded after:bg-border hover:after:bg-primary-500 focus-visible:after:bg-primary-500',
      prominent && 'top-1/2 flex h-6 w-6 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full bg-surface text-text-muted/80 after:hidden hover:text-text-primary',
      resize.dragging && (prominent ? 'text-text-primary' : 'after:bg-primary-600')
    )}
  >
    {prominent && <GripVertical className="h-4 w-4" aria-hidden />}
  </span>
)

/**
 * Put on the header of a table's LAST column. A table set to fill its container hands any spare width to every column, so
 * a resized column would not follow the drag; this makes the last column take all of it instead.
 */
export const fillRemainingWidth: React.CSSProperties = { width: '100%' }

/** The inline width of a resizable column's cells (min and max too, so a table's auto layout cannot stretch it). */
export const columnWidthStyle = (width: number): React.CSSProperties => ({ width, minWidth: width, maxWidth: width })

/** Frozen on the left at `left`: headers sit above body cells (z 20 vs 5), both under a sticky header row. */
export const pinnedStyle = (left: number, width: number, header = false): React.CSSProperties => ({
  position: 'sticky',
  left,
  zIndex: header ? 20 : 5,
  ...columnWidthStyle(width),
})
/**
 * The first columns of a table frozen at fixed `widths`: `head(i)` / `cell(i)` give the sticky style of the i-th one
 * (its left edge is the widths before it), and the last also gets the divider that shows where scrolling content slides under.
 */
export const frozenColumns = (widths: readonly number[]) => {
  const left = (index: number) => widths.slice(0, index).reduce((sum, width) => sum + width, 0)
  const edge = (index: number) => (index === widths.length - 1 ? 'border-r border-r-border' : '')
  return {
    head: (index: number) => ({ style: pinnedStyle(left(index), widths[index], true), className: `${PINNED_HEAD} ${edge(index)}` }),
    cell: (index: number) => ({ style: pinnedStyle(left(index), widths[index]), className: `${PINNED_CELL} ${edge(index)}` }),
  }
}

/** Every header is forced to z-30 by a global rule, so the pinned ones are lifted above it (else the other headers slide over them). */
export const PINNED_HEAD = '[&&&&]:!z-40 bg-surface'
export const PINNED_CELL = 'bg-surface transition-colors group-hover/row:bg-secondary-50'
