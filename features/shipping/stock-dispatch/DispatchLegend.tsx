import React from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { DISPATCH_STATUS_META, DISPATCH_STATUSES } from './dispatchMeta'

/** How a dispatch moves, under the list. */
export const DispatchLegend: React.FC = () => (
  <div className="mt-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
    <h2 className="mb-2 text-sm font-semibold text-text-primary">Dispatch status</h2>
    <div className="flex flex-wrap items-center gap-2">
      {DISPATCH_STATUSES.map((status, index) => (
        <React.Fragment key={status}>
          {index > 0 && <span className="font-mono text-xs text-text-muted">→</span>}
          <StatusBadge label={DISPATCH_STATUS_META[status].label} tone={DISPATCH_STATUS_META[status].tone} />
        </React.Fragment>
      ))}
    </div>
    <p className="mt-2 text-xs text-text-muted">A new dispatch starts as pending shipment. It can be edited, or moved forward, until it is shipped; a shipped dispatch is locked.</p>
  </div>
)
