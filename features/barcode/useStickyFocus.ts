import { useEffect, type RefObject } from 'react'

const isEditable = (el: Element | null): boolean =>
  !!el && ((el as HTMLElement).isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/**
 * Keeps the field focused so a scan always lands in it: on load, after a tap elsewhere on the page and
 * when the user returns to the tab. Focus moving to another field (e.g. search) is left alone.
 */
export function useStickyFocus(ref: RefObject<HTMLInputElement>, enabled: boolean): void {
  useEffect(() => {
    const input = ref.current
    if (!input || !enabled) return

    const refocus = () => {
      if (document.visibilityState === 'visible' && !isEditable(document.activeElement)) input.focus({ preventScroll: true })
    }
    // Wait for the blur to settle, so a tap on another field keeps its focus
    const onBlur = () => setTimeout(refocus, 0)

    refocus()
    input.addEventListener('blur', onBlur)
    window.addEventListener('focus', refocus)
    document.addEventListener('visibilitychange', refocus)
    return () => {
      input.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', refocus)
      document.removeEventListener('visibilitychange', refocus)
    }
  }, [ref, enabled])
}
