import type { ChannelId } from '../channelReport.types'

/** A rule of ours that makes a channel's figures differ from the raw orders, as the help popup words it. */
export interface ReportRule {
  title: string
  summary: string
  /** All must hold for the rule to apply. */
  conditions: string[]
}

/** The help popup of each channel's Live Report. A channel with no rules gets no help icon. */
export const REPORT_RULES: Partial<Record<ChannelId, ReportRule[]>> = {
  // Keep in step with the backend: carriers/walmart/walmart.business-rules.ts
  walmart: [
    {
      title: 'Leftover “Created” orders',
      summary: 'Walmart sometimes keeps sending a PO that Seller Center no longer lists. It is left out of sales, units, orders and tax when all of these are true:',
      conditions: [
        'The line is still “Created”.',
        'It was ordered more than 7 days ago.',
        'Another PO under the same Order # has already shipped or delivered the same SKU.',
      ],
    },
  ],
}
