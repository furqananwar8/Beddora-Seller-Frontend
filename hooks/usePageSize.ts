import { usePathname } from 'next/navigation'
import { PAGE_SIZE_OPTIONS, useGetPageSizesQuery, useSavePageSizeMutation } from '@/services/api/pagePreferences.api'

/** The screen's address; a pop-up adds its `scope` so its choice stays apart from the table behind it. */
function usePageKey(scope?: string) {
  const pathname = usePathname()
  return scope ? `${pathname}#${scope}` : pathname
}

/** Rows per page for the current screen or pop-up: the signed-in user's saved choice, else `fallback`. */
export function usePageSize(fallback = 10, scope?: string): number {
  const pageKey = usePageKey(scope)
  const { data } = useGetPageSizesQuery()
  const saved = data?.[pageKey]
  if (saved && (PAGE_SIZE_OPTIONS as readonly number[]).includes(saved)) return saved
  // A screen default that isn't one of the choices snaps to the nearest, so the picker always shows a real option
  return PAGE_SIZE_OPTIONS.reduce((best, n) => (Math.abs(n - fallback) < Math.abs(best - fallback) ? n : best))
}

/** Saves the rows-per-page choice for the current screen or pop-up. */
export function useSavePageSize(scope?: string) {
  const pageKey = usePageKey(scope)
  const [save] = useSavePageSizeMutation()
  return (pageSize: number) => { void save({ pageKey, pageSize }) }
}
