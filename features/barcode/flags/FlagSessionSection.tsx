'use client'

import React from 'react'
import { Badge } from '@/design-system/badges'
import { DrawerDetail as Detail, DrawerDetails, DrawerSection as Section } from '@/features/shipping/shared/SideDrawer'
import { StatusChip } from '@/features/barcode/session/StatusChip'
import { DIRECTION_META, SOURCE_LABEL, channelName, sessionCode } from '@/features/barcode/session/scanSession'
import { useGetScanSessionQuery } from '@/services/api/barcode.api'
import { flagWhen } from './flagMeta'

/** The scanning session a flag came from, read only: who scanned, when and how it counted. */
export const FlagSessionSection: React.FC<{ sessionId: number }> = ({ sessionId }) => {
  const { data: session, isLoading, isError } = useGetScanSessionQuery(sessionId)

  return (
    <Section title={`Session ${sessionCode(sessionId)}`}>
      {isLoading && <p className="text-sm text-text-muted">Loading session…</p>}
      {isError && <p className="text-sm text-text-muted">Could not load the session.</p>}
      {session && (
        <DrawerDetails>
          <Detail label="Status">
            <StatusChip session={session} />
          </Detail>
          <Detail label="Type">
            <Badge variant={DIRECTION_META[session.direction].badge} size="sm">
              {DIRECTION_META[session.direction].label}
            </Badge>
          </Detail>
          <Detail label="Source">
            {SOURCE_LABEL[session.scenario]} · {session.ref}
          </Detail>
          <Detail label="Channel">{channelName(session.channel)}</Detail>
          <Detail label="Started by">
            {session.startedBy.name ?? '-'} · {flagWhen(session.startedAt)}
          </Detail>
          {session.by.id !== session.startedBy.id && <Detail label="Held by">{session.by.name ?? '-'}</Detail>}
          <Detail label="Ended">{session.endedAt ? flagWhen(session.endedAt) : '-'}</Detail>
          <Detail label="Scanned">
            {session.scanned} of {session.expected} · {session.matched} matched · {session.notMatched} not matched
          </Detail>
        </DrawerDetails>
      )}
    </Section>
  )
}
