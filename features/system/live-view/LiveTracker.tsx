'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import type { LiveFeedItem } from '@/services/api/systemLiveView.api'
import { LIVE_VIEW_INGEST, LIVE_VIEW_ROUTE, PRIVATE_SELECTOR } from './liveViewMeta'

const FLUSH_MS = 2000
const SNAPSHOT_EVERY_MS = 5 * 60 * 1000
const IDLE_AFTER_MS = 30_000
const CLICKABLE = 'button, a, [role="button"], [role="tab"], [role="menuitem"], summary, label'
const FIELD = 'input, textarea, select'

const tabId = (): string => {
  try {
    let id = sessionStorage.getItem('lvTab')
    if (!id) {
      id = Math.random().toString(36).slice(2, 10)
      sessionStorage.setItem('lvTab', id)
    }
    return id
  } catch {
    return 'tab'
  }
}

const clean = (text: string | null | undefined, max = 60): string => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** A readable name for a control without ever reading what was typed into it. */
function fieldName(element: Element): string {
  const input = element as HTMLInputElement
  const aria = clean(element.getAttribute('aria-label'))
  if (aria) return aria
  const labelled = input.id ? clean(document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent) : ''
  if (labelled) return labelled
  const wrapping = clean(element.closest('label')?.textContent)
  if (wrapping) return wrapping
  return clean(input.placeholder) || clean(input.name) || 'a field'
}

/**
 * Records the signed-in person's screen (page changes, not video) and what they do, and sends it in small batches.
 * Inputs are masked and anything marked data-private is blocked in the browser, so it never leaves the tab.
 * It is mounted only inside the signed-in app, so the login and password-reset pages are never recorded, and it stands
 * down on the Live view page itself so watching never records the watcher watching.
 */
export const LiveTracker: React.FC = () => {
  const pathname = usePathname()
  const paused = pathname.startsWith(LIVE_VIEW_ROUTE)
  const pathRef = useRef(pathname)
  const feedRef = useRef<LiveFeedItem[]>([])

  useEffect(() => {
    pathRef.current = pathname
    if (paused) return
    const timer = setTimeout(() => {
      const title = clean(document.title.replace(/\s*\|\s*Beddora\s*$/i, ''), 80)
      feedRef.current.push({ ts: Date.now(), kind: 'nav', label: `Opened ${pathname}`, detail: title || undefined, path: pathname })
    }, 400)
    return () => clearTimeout(timer)
  }, [pathname, paused])

  useEffect(() => {
    if (paused) return
    let stopRecording: (() => void) | undefined
    let disposed = false
    const events: unknown[] = []
    const tab = tabId()
    let lastActivity = Date.now()
    let idle = false
    let lastField = ''
    let lastFieldAt = 0
    let takeSnapshot: (() => void) | undefined
    let lastAsk = 0

    const note = (item: Omit<LiveFeedItem, 'ts'>) => feedRef.current.push({ ...item, ts: Date.now() })

    const flush = (final = false) => {
      if (events.length === 0 && feedRef.current.length === 0) return
      const body = JSON.stringify({ tab, href: pathRef.current, events: events.splice(0, events.length), feed: feedRef.current.splice(0, feedRef.current.length) })
      void fetch(LIVE_VIEW_INGEST, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body, keepalive: final && body.length < 60_000 })
        .then((response) => (response.ok ? response.json() : null))
        .then((reply: { data?: { needSnapshot?: boolean } } | null) => {
          // The server has no full snapshot of this screen (it restarted, or trimmed it): send one now so it can be shown
          if (reply?.data?.needSnapshot && !final && Date.now() - lastAsk > 15_000) {
            lastAsk = Date.now()
            takeSnapshot?.()
          }
        })
        .catch(() => undefined)
    }

    const active = () => {
      lastActivity = Date.now()
      if (idle) {
        idle = false
        note({ kind: 'active', label: 'Back to work' })
      }
    }
    const onClick = (event: MouseEvent) => {
      active()
      const target = event.target as Element | null
      const control = target?.closest?.(CLICKABLE)
      if (!control || control.closest(PRIVATE_SELECTOR) || control.matches(FIELD)) return
      const name = clean(control.getAttribute('aria-label')) || clean(control.textContent) || clean(control.getAttribute('title'))
      if (name) note({ kind: 'click', label: `Clicked "${name}"`, path: pathRef.current })
    }
    const onFocus = (event: FocusEvent) => {
      const target = event.target as Element | null
      if (!target?.matches?.(FIELD) || target.matches(PRIVATE_SELECTOR) || target.closest('[data-private]')) return
      const name = fieldName(target)
      const now = Date.now()
      if (name === lastField && now - lastFieldAt < 3000) return
      lastField = name
      lastFieldAt = now
      note({ kind: 'focus', label: `Editing field: ${name}`, path: pathRef.current })
    }
    const onVisibility = () => note({ kind: 'visibility', label: document.hidden ? 'Switched to another tab' : 'Came back to this tab' })
    const onPageHide = () => flush(true)

    document.addEventListener('click', onClick, true)
    document.addEventListener('focusin', onFocus, true)
    document.addEventListener('keydown', active, true)
    document.addEventListener('mousemove', active, true)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    const flushTimer = setInterval(() => flush(), FLUSH_MS)
    const idleTimer = setInterval(() => {
      if (!idle && Date.now() - lastActivity > IDLE_AFTER_MS) {
        idle = true
        note({ kind: 'idle', label: 'No activity for 30s' })
      }
    }, 5000)

    void import('rrweb').then(({ record }) => {
      if (disposed) return
      takeSnapshot = () => record.takeFullSnapshot()
      stopRecording = record({
        emit: (event) => {
          events.push(event)
          // The first full snapshot is what makes the screen replayable at all: send it right away.
          if ((event as { type?: number }).type === 2) flush()
        },
        maskAllInputs: true,
        blockSelector: PRIVATE_SELECTOR,
        maskTextSelector: '[data-private]',
        checkoutEveryNms: SNAPSHOT_EVERY_MS,
        sampling: { mousemove: 80, scroll: 150, input: 'last' },
        inlineStylesheet: true,
        recordCanvas: false,
        collectFonts: false,
      })
    })

    return () => {
      disposed = true
      stopRecording?.()
      clearInterval(flushTimer)
      clearInterval(idleTimer)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('focusin', onFocus, true)
      document.removeEventListener('keydown', active, true)
      document.removeEventListener('mousemove', active, true)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      flush(true)
    }
  }, [paused])

  return null
}
