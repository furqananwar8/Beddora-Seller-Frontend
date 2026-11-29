import { useSyncExternalStore } from 'react'
import { API_BASE_URL } from '@/services/api/baseApi'

/**
 * The profile picture upload, kept outside React so it survives leaving the Profile tab: the server's `user.profile` events
 * (progress while the file arrives, done, failed) are folded in by `ProfileEventListener`, which also toasts the end of it.
 */

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export type AvatarUploadState =
  | { status: 'idle' }
  | { status: 'sending' | 'saving'; name: string; loaded: number; total: number; percent: number }
  | { status: 'done'; name: string }
  | { status: 'failed'; name: string; error: string }

let state: AvatarUploadState = { status: 'idle' }
const listeners = new Set<() => void>()
const set = (next: AvatarUploadState) => {
  state = next
  listeners.forEach((listener) => listener())
}

export const avatarUploadStore = {
  get: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
  reset: () => set({ status: 'idle' }),
}

export const useAvatarUpload = () => useSyncExternalStore(avatarUploadStore.subscribe, avatarUploadStore.get, avatarUploadStore.get)

/** What a picked file is wrong with, or null when it can be uploaded. */
export const avatarFileProblem = (file: File): string | null =>
  !AVATAR_TYPES.includes(file.type) ? 'Choose a JPG, PNG, WEBP or GIF image. Documents and other files are not allowed.' : file.size > AVATAR_MAX_BYTES ? 'The picture is larger than 5 MB.' : null

export type AvatarEvent =
  | { type: 'avatar-progress'; data: { stage: 'receiving' | 'saving'; name: string; loaded?: number; total?: number; percent: number } }
  | { type: 'avatar-done'; data: { name: string; version: number } }
  | { type: 'avatar-failed'; data: { name: string; reason: string } }

/** Folds one server event in; returns the version of the new picture when this event finished it (once), or the failure when it ended it (once). */
export function applyAvatarEvent(event: AvatarEvent): { done?: { version: number; name: string }; failed?: { error: string; name: string } } {
  if (event.type === 'avatar-progress') {
    const { stage, name, loaded = 0, total = 0, percent } = event.data
    // A late progress event must not pull a finished upload back
    if (state.status === 'done' || state.status === 'failed') return {}
    set({ status: stage === 'saving' ? 'saving' : 'sending', name, loaded, total: total || (state.status === 'sending' ? state.total : 0), percent })
    return {}
  }
  if (event.type === 'avatar-done') {
    set({ status: 'done', name: event.data.name })
    return { done: { version: event.data.version, name: event.data.name } }
  }
  // The server may report the same failure from two places: tell once
  if (state.status === 'failed') return {}
  set({ status: 'failed', name: event.data.name, error: event.data.reason })
  return { failed: { error: event.data.reason, name: event.data.name } }
}

/** Sends the picture. Progress comes back as events; the answer only matters when the server could not even take the request. */
export async function uploadAvatar(file: File): Promise<void> {
  set({ status: 'sending', name: file.name, loaded: 0, total: file.size, percent: 0 })
  const body = new FormData()
  body.append('avatar', file)
  try {
    const response = await fetch(`${API_BASE_URL}/users/me/avatar`, { method: 'POST', body, credentials: 'include', headers: { 'X-Upload-Name': encodeURIComponent(file.name) } })
    if (!response.ok && state.status !== 'failed') {
      const payload = await response.json().catch(() => null)
      set({ status: 'failed', name: file.name, error: payload?.error ?? payload?.message ?? 'The picture could not be uploaded.' })
    }
  } catch {
    if (state.status !== 'failed') set({ status: 'failed', name: file.name, error: 'The picture could not be uploaded. Check your connection.' })
  }
}
