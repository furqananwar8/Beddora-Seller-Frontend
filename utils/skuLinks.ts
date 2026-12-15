/** Where a SKU opens in the app. One place, so every screen links the same way (always opened in a new tab by NewTabLink). */
const searchHref = (path: string, params: Record<string, string>) => `/dashboard/inventory/${path}?${new URLSearchParams(params)}`

/** An internal (warehouse) SKU in Warehouse Inventory. */
export const warehouseSkuHref = (sku: string) => searchHref('warehouse-inventory', { search: sku })

/** A channel SKU in Channel Inventory, narrowed to its channel when that is one the screen knows. */
export const channelSkuHref = (sku: string, channel?: string) =>
  searchHref('channel-inventory', { ...(channel && ['amazon', 'walmart', 'temu', 'tiktok'].includes(channel) ? { channel } : {}), search: sku })
