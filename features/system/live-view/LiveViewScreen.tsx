'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import 'rrweb/dist/style.css'
import { Container } from '@/components/layout'
import { EmptyState } from '@/components/data-display/EmptyState'
import { Badge } from '@/design-system/badges'
import { Button } from '@/design-system/buttons'
import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { LiveFeedItem, LiveUser, useGetLiveUsersQuery, useGetLiveViewAccessQuery, useKeepLiveUserMutation, useReleaseLiveUserMutation } from '@/services/api/systemLiveView.api'
import { cn } from '@/utils/cn'
import { formatAgo, formatClock, KIND_LABEL, LIVE_VIEW_TOPIC, loadFeed, loadHistory, stopWatchingUser, watchUser } from './liveViewMeta'

type Mode = 'live' | 'history'
type ReplayerLike = {
  addEvent: (event: never) => void
  startLive: () => void
  play: (offset?: number) => void
  pause: (offset?: number) => void
  destroy: () => void
  getCurrentTime: () => number
  getMetaData: () => { totalTime: number; startTime: number }
  setConfig: (config: Record<string, unknown>) => void
  on: (event: string, handler: (payload: never) => void) => void
}

const useNow = (ms = 1000): number => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(timer)
  }, [ms])
  return now
}

export const LiveViewScreen: React.FC = () => {
  const { data: access, isLoading } = useGetLiveViewAccessQuery()
  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 px-1 sm:mb-6">
        <h1 className="flex items-center gap-3 text-xl font-bold text-text-primary sm:text-2xl">
          Live view
          {access?.allowed && <span className="rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold text-success-700">● LIVE</span>}
        </h1>
        <p className="mt-1 text-sm text-text-muted">Watch what a person is doing in the app, or go back through their recent activity. Everyone is recorded for a short while; keep a person to hold their whole day.</p>
      </div>
      {isLoading ? <p className="text-sm text-text-muted">Loading…</p> : access?.allowed ? <Workspace /> : <EmptyState title="You do not have access to this screen" description="Ask an admin if you need to see what people are doing in the app." />}
    </Container>
  )
}

const Workspace: React.FC = () => {
  const { data: users = [], isLoading } = useGetLiveUsersQuery(undefined, { pollingInterval: 5000 })
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const now = useNow()
  const selected = users.find((user) => user.userId === selectedId) ?? null

  useEffect(() => {
    if (selectedId === null && users.length > 0) setSelectedId(users[0].userId)
  }, [selectedId, users])

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="rounded-lg border border-border bg-surface p-2 shadow-sm">
        <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-text-muted">People ({users.length})</p>
        {isLoading && <p className="px-2 py-3 text-sm text-text-muted">Loading…</p>}
        {!isLoading && users.length === 0 && <p className="px-2 py-3 text-sm text-text-muted">Nobody has been active in the last few minutes.</p>}
        <ul className="max-h-[70vh] overflow-y-auto">
          {users.map((user) => {
            const online = now - user.lastSeenAt < 15_000
            return (
              <li key={user.userId}>
                <button type="button" onClick={() => setSelectedId(user.userId)} className={cn('flex w-full flex-col gap-0.5 rounded-md px-2 py-2 text-left hover:bg-surface-muted', user.userId === selectedId && 'bg-surface-muted ring-1 ring-border')}>
                  <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
                    <span className={cn('h-2 w-2 rounded-full', online ? 'bg-success-500' : 'bg-border')} />
                    <span className="truncate">{user.name || user.email}</span>
                    {user.kept && <Badge variant="warning">Kept</Badge>}
                  </span>
                  <span className="truncate pl-4 text-xs text-text-muted">{user.href ?? 'No page yet'}</span>
                  <span className="pl-4 text-xs text-text-muted">{formatAgo(user.lastSeenAt, now)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      {selected ? <Viewer key={selected.userId} user={selected} now={now} /> : <EmptyState title="Pick a person" description="Choose someone on the left to watch their screen and activity." />}
    </div>
  )
}

const Viewer: React.FC<{ user: LiveUser; now: number }> = ({ user, now }) => {
  const { success, failure } = useApiFeedback()
  const [keep, { isLoading: keeping }] = useKeepLiveUserMutation()
  const [release, { isLoading: releasing }] = useReleaseLiveUserMutation()
  const [mode, setMode] = useState<Mode>('live')
  const [reload, setReload] = useState(0)
  const [feed, setFeed] = useState<LiveFeedItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading')
  const [windowMinutes, setWindowMinutes] = useState(30)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [total, setTotal] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [expanded, setExpanded] = useState(false)

  const panelRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const replayerRef = useRef<ReplayerLike | null>(null)
  const tabRef = useRef<string | null>(null)
  const seenRef = useRef(new Set<string>())
  const modeRef = useRef(mode)
  const baseRef = useRef(0)
  const dimRef = useRef<{ width: number; height: number } | null>(null)
  modeRef.current = mode

  const fit = useCallback(() => {
    const stage = stageRef.current
    const wrapper = stage?.querySelector<HTMLElement>('.replayer-wrapper')
    const dim = dimRef.current
    if (!stage || !wrapper || !dim) return
    const scale = Math.min(stage.clientWidth / dim.width, stage.clientHeight / dim.height)
    wrapper.style.position = 'absolute'
    wrapper.style.transformOrigin = 'top left'
    wrapper.style.transform = `scale(${scale})`
    wrapper.style.left = `${Math.max(0, (stage.clientWidth - dim.width * scale) / 2)}px`
    wrapper.style.top = '0px'
  }, [])

  // Tell the server someone is watching, so it forwards this person's changes live. It lapses by itself if this tab closes.
  useEffect(() => {
    void watchUser(user.userId).catch(() => undefined)
    const timer = setInterval(() => void watchUser(user.userId).catch(() => undefined), 10_000)
    return () => {
      clearInterval(timer)
      void stopWatchingUser(user.userId)
    }
  }, [user.userId])

  // Build the screen: from the retained recording, then (live mode) follow the tail.
  useEffect(() => {
    let cancelled = false
    let replayer: ReplayerLike | null = null
    const stage = stageRef.current
    setStatus('loading')
    setPlaying(false)
    seenRef.current = new Set()
    ;(async () => {
      try {
        const [history, items, rrweb] = await Promise.all([loadHistory(user.userId), loadFeed(user.userId), import('rrweb')])
        if (cancelled || !stage) return
        setFeed(items)
        setWindowMinutes(history.windowMinutes)
        const latestTab = history.all.length > 0 ? history.all[history.all.length - 1].tab : null
        tabRef.current = latestTab
        history.all.forEach((entry) => seenRef.current.add(entry.id))
        const events = history.all.filter((entry) => entry.tab === latestTab).flatMap((entry) => entry.events)
        stage.innerHTML = ''
        dimRef.current = null
        const Replayer = rrweb.Replayer as unknown as new (events: unknown[], config: Record<string, unknown>) => ReplayerLike
        const base = { root: stage, mouseTail: { strokeStyle: '#dc2626', lineWidth: 2 }, showWarning: false }
        if (modeRef.current === 'live') {
          replayer = new Replayer([], { ...base, liveMode: true })
          replayer.startLive()
          events.forEach((event) => replayer?.addEvent(event as never))
        } else {
          if (events.length < 2) {
            setStatus('empty')
            return
          }
          replayer = new Replayer(events, { ...base, skipInactive: true, speed })
          const meta = replayer.getMetaData()
          baseRef.current = meta.startTime
          setTotal(meta.totalTime)
          setTime(0)
          replayer.on('finish', (() => setPlaying(false)) as never)
        }
        replayer.on('resize', ((dim: { width: number; height: number }) => {
          dimRef.current = dim
          fit()
        }) as never)
        replayerRef.current = replayer
        setStatus(events.length === 0 ? 'empty' : 'ready')
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()
    return () => {
      cancelled = true
      replayerRef.current = null
      try {
        replayer?.destroy()
      } catch {
        /* the replayer may already be gone */
      }
      if (stage) stage.innerHTML = ''
    }
    // speed is applied through setConfig below; rebuilding on a speed change would lose the position
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.userId, mode, reload, fit])

  useEffect(() => {
    const observer = new ResizeObserver(() => fit())
    if (stageRef.current) observer.observe(stageRef.current)
    return () => observer.disconnect()
  }, [fit])

  useEffect(() => {
    const onChange = () => {
      setExpanded(document.fullscreenElement === panelRef.current)
      setTimeout(fit, 50)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [fit])

  // History playhead
  useEffect(() => {
    if (mode !== 'history' || !playing) return
    const timer = setInterval(() => {
      const current = replayerRef.current?.getCurrentTime()
      if (typeof current === 'number') setTime(current)
    }, 250)
    return () => clearInterval(timer)
  }, [mode, playing])

  // Live changes
  useRealtime(LIVE_VIEW_TOPIC, (message) => {
    const data = message.data as { userId?: number; id?: string; tab?: string; events?: unknown[]; items?: LiveFeedItem[] }
    if (data.userId !== user.userId) return
    if (message.type === 'feed' && data.items) setFeed((previous) => [...previous, ...(data.items ?? [])].slice(-2000))
    if (message.type !== 'rr' || modeRef.current !== 'live' || !data.events) return
    if (data.id && seenRef.current.has(data.id)) return
    if (data.id) seenRef.current.add(data.id)
    const startsNewScreen = data.events.some((event) => (event as { type?: number }).type === 2)
    if (data.tab !== tabRef.current) {
      // Another tab of theirs: follow it once it sends a full snapshot
      if (startsNewScreen) setReload((count) => count + 1)
      return
    }
    data.events.forEach((event) => replayerRef.current?.addEvent(event as never))
  })

  const seek = (offset: number) => {
    const replayer = replayerRef.current
    if (!replayer) return
    setTime(offset)
    if (playing) replayer.play(offset)
    else replayer.pause(offset)
  }
  const togglePlay = () => {
    const replayer = replayerRef.current
    if (!replayer) return
    if (playing) replayer.pause()
    else replayer.play(time >= total ? 0 : time)
    setPlaying(!playing)
  }
  const changeSpeed = (next: number) => {
    setSpeed(next)
    replayerRef.current?.setConfig({ speed: next })
  }
  const expand = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void panelRef.current?.requestFullscreen?.()
  }
  const toggleKeep = async () => {
    try {
      if (user.kept) await release(user.userId).unwrap()
      else await keep(user.userId).unwrap()
      success(user.kept ? 'Recording released: it returns to the short window' : 'Keeping this person’s recording for the rest of the day')
    } catch (error) {
      failure(error, 'Could not change the recording')
    }
  }

  const online = now - user.lastSeenAt < 15_000
  const latest = feed.length > 0 ? feed[feed.length - 1] : null

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm">
        <span className={cn('h-2.5 w-2.5 rounded-full', online ? 'bg-success-500' : 'bg-border')} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-text-primary">{user.name || user.email}</p>
          <p className="truncate text-xs text-text-muted">
            {online ? 'Active now' : `Last seen ${formatAgo(user.lastSeenAt, now)}`} · {user.href ?? 'No page yet'}
          </p>
        </div>
        <div className="flex rounded-lg border border-border p-0.5">
          {(['live', 'history'] as const).map((value) => (
            <button key={value} type="button" onClick={() => setMode(value)} className={cn('rounded-md px-3 py-1 text-sm font-medium', mode === value ? 'bg-primary-500 text-white' : 'text-text-muted hover:text-text-primary')}>
              {value === 'live' ? 'Live' : 'History'}
            </button>
          ))}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => setReload((count) => count + 1)}>
          Reload
        </Button>
        <Button type="button" size="sm" variant={user.kept ? 'secondary' : 'outline'} disabled={keeping || releasing} onClick={() => void toggleKeep()}>
          {user.kept ? 'Release' : 'Keep for the day'}
        </Button>
      </div>

      {latest && (
        <div className="mb-3 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
          <p className="text-xs text-text-muted">Latest</p>
          <p className="text-sm font-medium text-text-primary">{latest.label}</p>
        </div>
      )}

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div ref={panelRef} className={cn('flex flex-col rounded-lg border border-border bg-surface shadow-sm rr-block', expanded && 'rounded-none')}>
          <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-text-muted">
            <span>{mode === 'live' ? 'Screen, live' : 'Screen, replay'}</span>
            <button type="button" onClick={expand} className="rounded-md border border-border px-2 py-1 font-medium text-text-primary hover:bg-surface-muted">
              {expanded ? 'Exit full screen' : 'Expand'}
            </button>
          </div>
          <div className={cn('relative w-full overflow-hidden bg-surface-muted', expanded ? 'flex-1' : 'h-[60vh]')}>
            <div ref={stageRef} className="absolute inset-0" />
            {status !== 'ready' && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface-muted/80 px-6 text-center text-sm text-text-muted">
                {status === 'loading' && 'Loading the recording…'}
                {status === 'empty' && 'Nothing recorded for this person yet. Their screen appears as soon as they use the app.'}
                {status === 'error' && 'Could not load the recording. Try Reload.'}
              </div>
            )}
          </div>
          {mode === 'history' && status === 'ready' && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border px-3 py-2">
              <Button type="button" size="sm" variant="outline" onClick={togglePlay}>
                {playing ? 'Pause' : 'Play'}
              </Button>
              <input type="range" aria-label="Playhead" min={0} max={Math.max(total, 1)} value={Math.min(time, total)} onChange={(event) => seek(Number(event.target.value))} className="min-w-[160px] flex-1" />
              <span className="text-xs tabular-nums text-text-muted">
                {formatClock(baseRef.current + time)} / {formatClock(baseRef.current + total)}
              </span>
              <select aria-label="Speed" value={speed} onChange={(event) => changeSpeed(Number(event.target.value))} className="ds-input ds-input-default w-20 rounded-lg">
                {[1, 2, 4, 8].map((value) => (
                  <option key={value} value={value}>
                    {value}x
                  </option>
                ))}
              </select>
            </div>
          )}
          <p className="px-3 py-2 text-xs text-text-muted">
            Recording keeps the last {windowMinutes} minutes of everyone{user.kept ? '; this person is kept for the rest of the day' : ''}. Typed values are hidden and protected fields are blocked before anything is sent.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-3 shadow-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Activity</p>
          <FeedList items={feed} onPick={mode === 'history' && status === 'ready' ? (item) => seek(Math.max(0, item.ts - baseRef.current)) : undefined} />
        </div>
      </div>
    </div>
  )
}

const FeedList: React.FC<{ items: LiveFeedItem[]; onPick?: (item: LiveFeedItem) => void }> = ({ items, onPick }) => {
  const shown = [...items].reverse().slice(0, 200)
  if (shown.length === 0) return <p className="text-sm text-text-muted">No activity yet.</p>
  return (
    <ul className="max-h-[60vh] overflow-y-auto text-sm">
      {shown.map((item, index) => (
        <li key={`${item.ts}-${index}`}>
          <button type="button" disabled={!onPick} onClick={() => onPick?.(item)} className={cn('flex w-full items-start gap-2 border-t border-border py-1.5 text-left', onPick && 'hover:bg-surface-muted')}>
            <span className="w-16 shrink-0 text-xs tabular-nums text-text-muted">{formatClock(item.ts)}</span>
            <span className={cn('w-12 shrink-0 rounded px-1 text-center text-[10px] font-semibold', item.kind === 'save' ? 'bg-success-50 text-success-700' : item.kind === 'nav' ? 'bg-surface-muted font-bold text-text-primary' : 'bg-surface-muted text-text-muted')}>{KIND_LABEL[item.kind]}</span>
            <span className="min-w-0 flex-1 break-words text-text-primary">{item.label}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
