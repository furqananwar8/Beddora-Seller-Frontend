import { frozenColumns } from '@/components/column-resize-handle/ColumnResizeHandle'
import { useColumnResize } from './useColumnResize'

/**
 * A table's frozen left columns with ONE drag handle (put `<ColumnResizeHandle resize={resize} prominent />` on the last
 * one): dragging it grows or shrinks them all, keeping their starting proportions. The first `fixedCount` columns (a
 * toggle, say) keep their width. The width is remembered per browser under `storageKey`.
 */
export function useFrozenColumns(widths: readonly number[], storageKey: string, fixedCount = 0) {
  const total = widths.slice(fixedCount).reduce((sum, width) => sum + width, 0)
  const resize = useColumnResize({ initial: total, min: Math.round(total * 0.7), max: Math.round(total * 1.9), storageKey })
  const frozen = frozenColumns(widths.map((width, index) => (index < fixedCount ? width : Math.round((width * resize.width) / total))))
  return { frozen, resize }
}
