/** Channels the Settlement Report has a tab for, besides Amazon. */

export interface ChannelSettlementConfig {
  channel: string
  name: string
  /** The currencies the report can be shown in; the first is the default. */
  currencies: string[]
  /** The channel settles in UTC: offer the choice between UTC statement dates and Pacific days. */
  dayBasisChoice?: boolean
  /** Shown under the filters: what the data is and what it does not cover. */
  note: string
}

export const WALMART_SETTLEMENT: ChannelSettlementConfig = {
  channel: 'walmart',
  name: 'Walmart US',
  currencies: ['USD'],
  note: 'Walmart US, from Walmart\'s reconciliation report by posted date. Walmart.ca has no reconciliation feed, so it is not included. Ad spend is as settled; ACOS needs Walmart Connect\'s attributed sales.',
}

export const TIKTOK_SETTLEMENT: ChannelSettlementConfig = {
  channel: 'tiktok',
  name: 'TikTok Shop',
  currencies: ['USD', 'CAD'],
  dayBasisChoice: true,
  note: "TikTok Shop, from TikTok's own settled statements (Finance API) by statement date (generated daily at 00:00 UTC; switch between UTC dates and Pacific days next to the filters). Reserve held back by TikTok is not profit and shows in the reconciliation. Ad spend is what TikTok deducted at settlement; ACOS needs the Marketing API's attributed sales.",
}
