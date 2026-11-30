import { API_BASE_URL } from '@/services/api/baseApi'
import type { LiveFeedItem, LiveHistoryPage } from '@/services/api/systemLiveView.api'

export const LIVE_VIEW_ROUTE = '/dashboard/system/live'
export const LIVE_VIEW_TOPIC = 'system.live-view'
export const LIVE_VIEW_INGEST = `${API_BASE_URL}/system/live-view/ingest`

/**
 * Anything in the page marked with this attribute (or an input of these kinds) is never recorded:
 * the browser blocks it before a single byte leaves the tab.
 */
export const PRIVATE_SELECTOR = '[data-private], input[type="password"], input[autocomplete^="cc-"], input[autocomplete="one-time-code"]'

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/system/live-view${path}`, { credentials: 'include', ...init })
  if (!response.ok) throw new Error(`Live view request failed (${response.status})`)
  return ((await response.json()) as { data: T }).data
}

/** Every retained batch for a person, page by page (the window is short, so a few pages at most). */
export async function loadHistory(userId: number): Promise<LiveHistoryPage & { all: LiveHistoryPage['entries'] }> {
  let after: string | null = null
  let page: LiveHistoryPage | null = null
  const all: LiveHistoryPage['entries'] = []
  do {
    page = await getJson<LiveHistoryPage>(`/history?userId=${userId}&limit=200${after ? `&after=${after}` : ''}`)
    all.push(...page.entries)
    after = page.lastId
  } while (page.hasMore)
  return { ...page, all }
}

export const loadFeed = (userId: number) => getJson<LiveFeedItem[]>(`/feed?userId=${userId}`)

export const watchUser = (userId: number) =>
  getJson<{ ok: boolean }>('/watch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }) })

export const stopWatchingUser = (userId: number) => getJson<{ ok: boolean }>(`/watch?userId=${userId}`, { method: 'DELETE' }).catch(() => undefined)

export const KIND_LABEL: Record<LiveFeedItem['kind'], string> = { nav: 'NAV', click: 'CLICK', focus: 'FOCUS', save: 'SAVE', idle: 'IDLE', active: 'ACTIVE', visibility: 'TAB', error: 'ERROR' }

export const formatClock = (ts: number): string => new Date(ts).toLocaleTimeString('en-GB', { hour12: false })

export function formatAgo(ts: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - ts) / 1000))
  if (seconds < 5) return 'now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  return minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`
}
