'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'

interface GraphSelectionBarProps {
  total: number
  count: number
  allChecked: boolean
  canRestore: boolean
  busy: boolean
  selectAll: (all: boolean) => void
  removeChecked: () => void
  restoreLastEdit: () => void
  onUnlink: () => void
}

/** Bulk actions for the channel SKUs on the graph: select them, remove them (keeping or deleting their bindings), or undo the last edit. */
export const GraphSelectionBar: React.FC<GraphSelectionBarProps> = ({ total, count, allChecked, canRestore, busy, selectAll, removeChecked, restoreLastEdit, onUnlink }) => (
  <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2">
    <label className="flex cursor-pointer items-center gap-2 text-sm text-text-primary">
      <input type="checkbox" checked={allChecked} onChange={(event) => selectAll(event.target.checked)} className="h-4 w-4" />
      Select all
    </label>
    <span className="text-xs text-text-muted">
      {count} of {total} selected
    </span>
    <div className="ml-auto flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" disabled={count === 0 || busy} onClick={removeChecked}>
        Remove
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={count === 0 || busy} onClick={onUnlink}>
        Remove and unlink
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={!canRestore || busy} onClick={restoreLastEdit}>
        Restore last edit
      </Button>
    </div>
  </div>
)
