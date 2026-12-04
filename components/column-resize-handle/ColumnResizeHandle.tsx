'use client'

import React from 'react'
import type { useColumnResize } from '@/hooks/useColumnResize'
import { cn } from '@/utils/cn'

interface ColumnResizeHandleProps {
  /** What `useColumnResize` returned for this column. */
  resize: ReturnType<typeof useColumnResize>
  /** Which column it resizes, for screen readers ("SKU"). */
  column: string
}

/**
 * The drag handle on a header cell's right edge. The cell must be positioned (a sticky header already is). Drag it,
 * press Left / Right when focused, or double-click to put the column back to its starting width.
 */
export const ColumnResizeHandle: React.FC<ColumnResizeHandleProps> = ({ resize, column }) => (
  <span
    {...resize.handleProps}
    aria-label={`Resize the ${column} column`}
    title="Drag to resize"
    className={cn(
      'absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none select-none after:absolute after:right-0 after:top-1/4 after:h-1/2 after:w-0.5 after:rounded after:bg-border hover:after:bg-primary-500 focus-visible:after:bg-primary-500',
      resize.dragging && 'after:bg-primary-600'
    )}
  />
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
/** Every header is forced to z-30 by a global rule, so the pinned ones are lifted above it (else the other headers slide over them). */
export const PINNED_HEAD = '[&&&&]:!z-40 bg-surface'
export const PINNED_CELL = 'bg-surface transition-colors group-hover/row:bg-secondary-50'
