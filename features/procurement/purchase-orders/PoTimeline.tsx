import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards/Card'
import type { PoEvent } from '@/services/api/procurement.api'
import { formatDateTime } from '@/utils/format'

const LABEL: Record<string, string> = {
  CREATED: 'Created',
  SUBMITTED: 'Submitted for approval',
  UPDATED: 'Edited',
  RESUBMITTED: 'Submitted for approval again after rejection',
  STEP_APPROVED: 'Approved',
  APPROVED: 'Approved and locked',
  READY_TO_SHIP: 'Marked Ready to ship',
  PARTIALLY_PACKED: 'Partially packed',
  FULLY_PACKED: 'Fully packed',
  PARTIALLY_SHIPPED: 'Partially shipped',
  FULLY_SHIPPED: 'Fully shipped',
  RECEIVED: 'Received at the warehouse',
  SHORT_CLOSED: 'Short closed',
  IN_PROGRESS: 'Back in production',
  IN_PRODUCTION: 'Production date set, in production',
  PRODUCTION_DATE_CHANGED: 'Production date changed',
  UNLOCKED: 'Unlocked for editing',
  EDITED_AFTER_UNLOCK: 'Edited while unlocked, locked again',
  LOCKED: 'Locked without changes',
  REJECTED: 'Rejected',
  CLOSED: 'Closed',
  REOPENED: 'Reopened',
}

/** Who did what to this PO, oldest first. */
export const PoTimeline: React.FC<{ events: PoEvent[] }> = ({ events }) =>
  events.length === 0 ? null : (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex max-h-96 flex-col gap-3 overflow-y-auto pr-2">
          {events.map((event) => (
            <li key={event.id} className="flex gap-3 text-sm">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-secondary-400" aria-hidden />
              <div className="min-w-0">
                <p className="text-text-primary">
                  <span className="font-medium">{LABEL[event.type] ?? event.type}</span>
                  {event.type === 'STEP_APPROVED' && typeof event.payload?.step === 'number' && <span className="text-text-secondary"> (step {event.payload.step})</span>}
                  {event.actor?.name && <span className="text-text-muted"> by {event.actor.name}</span>}
                </p>
                {typeof event.payload?.reason === 'string' && <p className="text-text-secondary">“{event.payload.reason}”</p>}
                <p className="text-xs text-text-muted">{formatDateTime(event.createdAt)}</p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
