'use client'

import React, { useState } from 'react'
import { CircleHelp } from 'lucide-react'
import { Modal } from '@/design-system/modals'
import { useCanAuditReports } from '@/hooks/useCanAuditReports'
import type { ChannelId } from '../channelReport.types'
import { REPORT_RULES } from '../config/reportRules'

/** The help icon of a channel's Live Report: opens the rules behind its figures. Needs the audit permission. */
export const ReportRulesButton: React.FC<{ channel: ChannelId }> = ({ channel }) => {
  const [isOpen, setOpen] = useState(false)
  const canAudit = useCanAuditReports()
  const rules = REPORT_RULES[channel]
  if (!rules || !canAudit) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="How these figures are calculated"
        title="How these figures are calculated"
        className="shrink-0 rounded-full p-2 text-text-muted hover:bg-surface-tertiary hover:text-text-primary"
      >
        <CircleHelp className="w-5 h-5" />
      </button>
      <Modal isOpen={isOpen} onClose={() => setOpen(false)} title="How these figures are calculated" closeOnEscape>
        <div className="space-y-5 text-sm text-text-secondary">
          {rules.map((rule) => (
            <section key={rule.title} className="space-y-2">
              <h3 className="font-semibold text-text-primary">{rule.title}</h3>
              <p>{rule.summary}</p>
              <ol className="list-decimal pl-5 space-y-1">
                {rule.conditions.map((condition) => (
                  <li key={condition}>{condition}</li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </Modal>
    </>
  )
}
