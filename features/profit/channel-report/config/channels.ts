import type { ChannelId } from '../channelReport.types'

/**
 * Presentation config per sales channel. Adding a channel = one entry here (plus its backend adapter).
 * Colour is always shown together with the channel name, never on its own. Colours stay clear of the app's near-black
 * primary, which the report's banner and tile headers use.
 */
export interface ChannelDefinition {
  id: ChannelId
  name: string
  color: string
  /** What the channel calls a listing's item id. */
  itemIdLabel: string
  /** Shown as a warning when the channel settles with a delay. */
  settlementNote?: string
  /** False when the channel's live report has no ad spend to show (default true). */
  hasAds?: boolean
  /** True when the live report shows refunds apart from sales: a Refunds tile cell, table column and breakdown section. Off for every channel for now. */
  showsRefunds?: boolean
}

const CHANNELS: ChannelDefinition[] = [
  { id: 'amazon', name: 'Amazon', color: '#FF9900', itemIdLabel: 'ASIN' },
  { id: 'walmart', name: 'Walmart', color: '#2563EB', itemIdLabel: 'Item ID', hasAds: false },
  { id: 'shopify', name: 'Shopify', color: '#5E8E3E', itemIdLabel: 'Variant' },
  { id: 'wayfair', name: 'Wayfair', color: '#7B189F', itemIdLabel: 'Wayfair SKU' },
  {
    id: 'temu',
    name: 'Temu',
    color: '#E11D48',
    itemIdLabel: 'Goods ID',
    settlementNote: 'Temu settles weekly, so its last few days may be incomplete.',
  },
  { id: 'tiktok', name: 'TikTok', color: '#0891B2', itemIdLabel: 'SKU ID' },
]

const CHANNEL_MAP = new Map(CHANNELS.map((channel) => [channel.id, channel]))

const FALLBACK_COLOR = '#6B7280'

/** Definition of a channel. Unknown ids (a channel the backend added first) still render with a neutral colour. */
export const getChannel = (id: ChannelId): ChannelDefinition =>
  CHANNEL_MAP.get(id) ?? { id, name: id, color: FALLBACK_COLOR, itemIdLabel: 'Item ID' }

export const channelHasAds = (id: ChannelId) => getChannel(id).hasAds !== false

export const channelShowsRefunds = (id: ChannelId) => getChannel(id).showsRefunds === true

export const getChannelName = (id: ChannelId) => getChannel(id).name

/** "Amazon + Walmart + Shopify" */
export const joinChannelNames = (ids: ChannelId[]) => ids.map(getChannelName).join(' + ')
