'use client'

import React, { memo } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { marketplaceName } from '../constants'
import { MappingStatusBadge } from '../MappingStatusBadge'
import { useGraphActions } from './GraphActions'
import type { ChannelNode } from './graphLayout'
import { NODE_WIDTH, WHOLE_NODE_HANDLE } from './graphLayout'

export const ChannelSkuNode = memo(function ChannelSkuNode({ data }: NodeProps<ChannelNode>) {
  const { select, dismissChannel, checked, toggleChecked, readOnly } = useGraphActions()
  const { row, status, selected, compact, height } = data

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => select(row.key)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          select(row.key)
        }
      }}
      aria-pressed={selected}
      title={row.productName ?? row.sku}
      style={{ width: NODE_WIDTH, height }}
      className={cn(
        'nodrag flex cursor-pointer items-center gap-2 rounded-md border bg-surface px-3 text-left transition-colors',
        selected ? 'border-primary-600 bg-secondary-50 ring-1 ring-primary-600' : 'border-border hover:border-secondary-400'
      )}
    >
      {!readOnly && (
        <input
          type="checkbox"
          checked={checked.has(row.key)}
          onChange={() => toggleChecked(row.key)}
          onClick={(event) => event.stopPropagation()}
          aria-label={`Select ${row.sku}`}
          className="nodrag nopan relative z-10 h-4 w-4 shrink-0 cursor-pointer"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-all font-mono text-xs text-text-primary">{row.sku}</span>
        {!compact && <span className="block truncate text-xs text-text-muted">{marketplaceName(row.marketplace)}{row.reference ? ` · ${row.reference}` : ''}</span>}
      </span>
      <MappingStatusBadge status={status} />
      {!readOnly && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            dismissChannel(row.key)
          }}
          aria-label={`Remove ${row.sku} from the graph`}
          title="Remove from the graph (its binding is kept)"
          // z-10: the whole-box link handle comes later in the DOM and would otherwise sit on top of the button
          className="nodrag nopan relative z-10 shrink-0 rounded p-0.5 text-text-muted hover:bg-danger-50 hover:text-danger-600"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
      {/* The whole box is the handle (invisible): press and drag from anywhere on it to an internal SKU to link them; a click still selects */}
      <Handle type="source" position={Position.Right} isConnectable={!readOnly} className={WHOLE_NODE_HANDLE} />
    </div>
  )
})
