import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { baseApi, tagTypes } from '@/services/api/baseApi'
import { useGetPageStateQuery, useSavePageStateMutation } from '@/services/api/pagePreferences.api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { mergeSavedState, readLocalPageState, writeLocalPageState } from '@/utils/pageState'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Filters that are staged, then applied: changing a box only edits the draft, and the list
 * reloads once on `apply`. `reset` clears every box back to its default and reloads.
 * `initial` starts somewhere other than the defaults (e.g. filters kept in the page address).
 * `options.persist` remembers the applied filters per user and screen (`persist: 'name'` tells apart several
 * filter sets on one screen), so coming back shows what was left. Filters carried in the page address win.
 */
export function useStagedFilters<T extends Record<string, unknown>>(
  defaults: T,
  onApply?: (applied: T) => void,
  initial: T = defaults,
  options?: { persist?: boolean | string },
) {
  const dispatch = useAppDispatch()
  const pathname = usePathname()
  const userId = useAppSelector((s) => s.auth.user?.id)
  const persist = options?.persist
  const pageKey = persist ? (typeof persist === 'string' ? `${pathname}#${persist}` : pathname) : null
  const canPersist = !!pageKey && !!userId && initial === defaults

  // First paint comes from this browser's copy; the server's copy (below) reconciles it.
  const [draft, setDraftState] = useState<T>(() =>
    canPersist && typeof window !== 'undefined' ? mergeSavedState(defaults, readLocalPageState(userId!, pageKey!)) : initial)
  const [applied, setApplied] = useState<T>(draft)
  const touched = useRef(false)
  const [savePageState] = useSavePageStateMutation()

  const remember = useCallback((state: T) => {
    if (!canPersist) return
    writeLocalPageState(userId!, pageKey!, state)
    void savePageState({ pageKey: pageKey!, state })
  }, [canPersist, userId, pageKey, savePageState])

  const { data: saved } = useGetPageStateQuery(pageKey ?? '', { skip: !canPersist, refetchOnMountOrArgChange: true })
  useEffect(() => {
    if (!canPersist || touched.current || !saved) return
    const next = mergeSavedState(defaults, saved.state)
    if (same(next, applied)) return
    setDraftState(next)
    setApplied(next)
    writeLocalPageState(userId!, pageKey!, next)
    onApply?.(next)
    // Only when the server's copy arrives: later edits are the user's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved])

  const setDraft = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    touched.current = true
    setDraftState((current) => ({ ...current, [key]: value }))
  }, [])

  /** Keys whose draft differs from what the list currently shows (they get the "changed" border). */
  const changed = useMemo(() => new Set((Object.keys(draft) as Array<keyof T>).filter((key) => !same(draft[key], applied[key]))), [draft, applied])

  /** Boxes set away from their default in the draft (enables Reset). */
  const activeCount = useMemo(() => (Object.keys(draft) as Array<keyof T>).filter((key) => !same(draft[key], defaults[key])).length, [draft, defaults])

  /** Filters actually narrowing the list right now. */
  const appliedCount = useMemo(() => (Object.keys(applied) as Array<keyof T>).filter((key) => !same(applied[key], defaults[key])).length, [applied, defaults])

  const apply = useCallback(() => {
    touched.current = true
    setApplied(draft)
    remember(draft)
    onApply?.(draft)
    // Applying the same filters again re-reads them: the list may have changed since it was loaded
    dispatch(baseApi.util.invalidateTags([...tagTypes]))
  }, [draft, onApply, dispatch, remember])

  const reset = useCallback(() => {
    touched.current = true
    setDraftState(defaults)
    setApplied(defaults)
    remember(defaults)
    onApply?.(defaults)
    dispatch(baseApi.util.invalidateTags([...tagTypes]))
  }, [defaults, onApply, dispatch, remember])

  return { draft, applied, setDraft, apply, reset, changed, pending: changed.size > 0, activeCount, appliedCount }
}
