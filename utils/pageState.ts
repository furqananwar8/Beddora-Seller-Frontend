/** Browser copy of a screen's saved state: shown at once, then the server's copy (which follows the user across devices) takes over. */
const PREFIX = 'pref:'

const storageKey = (userId: string, pageKey: string) => `${PREFIX}${userId}:${pageKey}`

export function readLocalPageState(userId: string, pageKey: string): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(storageKey(userId, pageKey))
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeLocalPageState(userId: string, pageKey: string, state: Record<string, unknown>) {
  try { window.localStorage.setItem(storageKey(userId, pageKey), JSON.stringify(state)) } catch { /* storage unavailable: the server copy still works */ }
}

/** Signing out: the next person on this browser must not see this user's saved filters. */
export function clearLocalPageStates() {
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith(PREFIX)) window.localStorage.removeItem(key)
  } catch { /* nothing to clear */ }
}

/**
 * Saved values laid over the screen's defaults. Only keys the screen still has, with the same kind of value,
 * are taken, so a renamed or retyped filter falls back to its default instead of breaking the screen.
 */
export function mergeSavedState<T extends Record<string, unknown>>(defaults: T, saved: Record<string, unknown> | null | undefined): T {
  if (!saved) return defaults
  const kind = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v)
  const out: Record<string, unknown> = { ...defaults }
  for (const key of Object.keys(defaults)) {
    if (!(key in saved)) continue
    const want = kind(defaults[key])
    const got = kind(saved[key])
    if (want === got || want === 'null' || got === 'null') out[key] = saved[key]
  }
  return out as T
}
