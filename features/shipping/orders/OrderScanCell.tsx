import React from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import type { OrderScan, OutScanState } from '../types'

const OUT: Record<OutScanState, { label: (scanned: number, expected: number) => string; tone: StatusTone }> = {
  NOT_SCANNED: { label: () => 'Not scanned', tone: 'neutral' },
  IN_PROGRESS: { label: (scanned, expected) => `Scanning ${scanned} of ${expected}`, tone: 'info' },
  SCANNED: { label: (scanned, expected) => `Scanned ${scanned} of ${expected}`, tone: 'success' },
  SHORT: { label: (scanned, expected) => `Scanned ${scanned} of ${expected}`, tone: 'warning' },
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '')

/** A badge that opens the scanning session in a new tab. */
const SessionLink: React.FC<{ id: number; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <a href={`/dashboard/barcode/session/${id}`} target="_blank" rel="noopener noreferrer" title={title} className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
    {children}
  </a>
)

/** The Scan status column: how much of the order was scanned out, and any returns scanned in later. Each badge opens its session. */
export const OrderScanCell: React.FC<{ scan?: OrderScan }> = ({ scan }) => {
  if (!scan) return <span className="text-text-muted">-</span>
  const { out, returns } = scan
  const meta = OUT[out.state]
  const badge = <StatusBadge label={meta.label(out.scanned, out.expected)} tone={meta.tone} />
  const note = out.state === 'IN_PROGRESS' ? `Session S-${out.sessionId} open, ${out.expected - out.scanned} left` : out.state === 'SHORT' ? `S-${out.sessionId} ended ${out.expected - out.scanned} short` : out.discardedSessionId && out.state === 'NOT_SCANNED' ? `S-${out.discardedSessionId} was discarded` : null
  return (
    <div className="flex flex-col items-center gap-1">
      {out.sessionId ? <SessionLink id={out.sessionId} title={`Open session S-${out.sessionId}`}>{badge}</SessionLink> : badge}
      {note && <span className="text-xs text-text-muted">{note}</span>}
      {returns.map((ret) => (
        <SessionLink key={ret.sessionId} id={ret.sessionId} title={`Open return session S-${ret.sessionId}`}>
          <StatusBadge label={`Returned ${ret.scanned}${ret.expected ? ` of ${ret.expected}` : ''}${ret.at ? ` · ${day(ret.at)}` : ''}`} tone="neutral" />
        </SessionLink>
      ))}
    </div>
  )
}
