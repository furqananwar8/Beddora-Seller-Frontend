/** Channels the Settlement Report has a tab for, besides Amazon. */

export interface ChannelSettlementConfig {
  channel: string
  name: string
  currency: string
  /** Shown under the filters: what the data is and what it does not cover. */
  note: string
}

export const WALMART_SETTLEMENT: ChannelSettlementConfig = {
  channel: 'walmart',
  name: 'Walmart US',
  currency: 'USD',
  note: 'Walmart US, from Walmart\'s reconciliation report by posted date. Walmart.ca has no reconciliation feed, so it is not included. Ad spend is as settled; ACOS needs Walmart Connect\'s attributed sales.',
}
