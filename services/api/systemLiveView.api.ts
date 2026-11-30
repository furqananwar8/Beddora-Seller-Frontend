import { baseApi } from './baseApi'
import { unwrap } from './finance.api'

export type LiveFeedKind = 'nav' | 'click' | 'focus' | 'save' | 'idle' | 'active' | 'visibility' | 'error'

export interface LiveFeedItem {
  ts: number
  tab?: string
  kind: LiveFeedKind
  label: string
  detail?: string
  path?: string
}

export interface LiveUser {
  userId: number
  name: string | null
  email: string
  lastSeenAt: number
  href: string | null
  kept: boolean
  keptUntil: number | null
}

export interface LiveHistoryEntry {
  id: string
  tab: string
  ts: number
  events: unknown[]
}

export interface LiveHistoryPage {
  entries: LiveHistoryEntry[]
  lastId: string | null
  hasMore: boolean
  tabs: string[]
  windowMinutes: number
}

const PATH = '/system/live-view'

export const systemLiveViewApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getLiveViewAccess: b.query<{ allowed: boolean }, void>({ query: () => `${PATH}/access`, transformResponse: unwrap, keepUnusedDataFor: 300 }),
    getLiveUsers: b.query<LiveUser[], void>({ query: () => `${PATH}/users`, transformResponse: unwrap, keepUnusedDataFor: 0 }),
    keepLiveUser: b.mutation<{ keptUntil: number }, number>({ query: (userId) => ({ url: `${PATH}/keep`, method: 'POST', body: { userId } }), transformResponse: unwrap }),
    releaseLiveUser: b.mutation<{ ok: boolean }, number>({ query: (userId) => ({ url: `${PATH}/keep?userId=${userId}`, method: 'DELETE' }), transformResponse: unwrap }),
  }),
})

export const { useGetLiveViewAccessQuery, useGetLiveUsersQuery, useKeepLiveUserMutation, useReleaseLiveUserMutation } = systemLiveViewApi
