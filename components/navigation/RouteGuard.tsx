'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { addNotification } from '@/store/ui.slice'
import { Logo } from '@/components/marketing'
import { isPublicRoute, DEFAULT_PUBLIC_ROUTE } from '@/lib/route'
import { LoadingSpinner } from '../ui/LoadingSpinner'
import { getRouteSubject, getRedirectRoute } from '@/lib/route-permissions'
import { Spinner } from '@/design-system/loaders'
import { Ability } from '@casl/ability'

type GuardState = 'checking' | 'allowed' | 'redirecting' | 'denied'

const DISABLED_ROUTE_PREFIXES: string[] = []

function isDisabledRoute(pathname: string | null): boolean {
  if (!pathname) return false
  return DISABLED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/')
  )
}

const NO_ACCESS_MESSAGE = "You don't have access to that page. Ask your admin to grant access."

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)
  const isAuthLoading = useAppSelector((state) => state.auth.isLoading)
  
  // Permissions come from persisted store or fresh API fetch
  const rules = useAppSelector((state) => state.permissions.rules)
  const permissionsLoaded = useAppSelector((state) => state.permissions.isLoaded)

  const ability = useMemo(() => new Ability(rules), [rules])
  const firstAllowedRoute = useMemo(() => getRedirectRoute(rules), [rules])

  // The last page the user was allowed on: a page they cannot open sends them back here, not to the main screen
  const lastAllowedPath = useRef<string | null>(null)
  const [guardState, setGuardState] = useState<GuardState>('checking')

  const isAuthenticated = Boolean(user)
  const isPublic = isPublicRoute(pathname)

  // A link (same tab or new tab) to a page the user cannot open does nothing but explain why, so nothing opens or moves
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || link.origin !== window.location.origin) return
      // New-tab links are checked too (else the new tab opens, then bounces to another page); Ctrl/Cmd/Shift-click on a normal link is the browser's own
      if (link.target !== '_blank' && (event.ctrlKey || event.metaKey || event.shiftKey)) return
      const subject = getRouteSubject(link.pathname)
      if (!subject || ability.can('read', subject)) return
      event.preventDefault()
      event.stopPropagation()
      dispatch(addNotification({ message: NO_ACCESS_MESSAGE, type: 'error' }))
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [ability, dispatch])

  useEffect(() => {
    // 1. Auth still hydrating (token refresh, localStorage read) → spinner
    if (isAuthLoading) {
      setGuardState('checking')
      return
    }

    // 2. Not authenticated
    if (!isAuthenticated) {
      // On a protected route → send to login
      if (!isPublic) {
        setGuardState('redirecting')
        router.replace(DEFAULT_PUBLIC_ROUTE)
      } else {
        // On a public route → allow
        setGuardState('allowed')
      }
      return
    }

    // 3. Authenticated but permissions not yet available
    //    (rules empty AND still fetching — happens on hard refresh before AuthInitializer finishes)
    if (isAuthenticated && rules.length === 0 && !permissionsLoaded) {
      setGuardState('checking')
      return
    }

    // 4. Authenticated + on a public route → redirect into app
    if (isPublic && isAuthenticated) {
      setGuardState('redirecting')
      router.replace(firstAllowedRoute || '/')
      return
    }

    // 5. Authenticated + on protected route → check CASL permission
    if (pathname) {
      const requiredSubject = getRouteSubject(pathname)

      // Route has a permission requirement and user lacks it
      if (requiredSubject && !ability.can('read', requiredSubject)) {
        if (!firstAllowedRoute) {
          setGuardState('denied') // nowhere to send them; redirecting would loop
          return
        }
        // Say why the page did not open instead of dropping the user on the main screen unexplained
        dispatch(addNotification({ message: NO_ACCESS_MESSAGE, type: 'error' }))
        setGuardState('redirecting')
        router.replace(lastAllowedPath.current ?? firstAllowedRoute)
        return
      }
    }

    // 6. Hardcoded disabled routes (remove once CASL replaces these)
    if (isDisabledRoute(pathname)) {
      setGuardState('redirecting')
      router.replace(firstAllowedRoute || '/')
      return
    }

    // 7. All checks passed
    lastAllowedPath.current = pathname
    setGuardState('allowed')
  }, [
    isAuthLoading,
    isAuthenticated,
    isPublic,
    pathname,
    router,
    dispatch,
    ability,
    rules.length,
    permissionsLoaded,
    firstAllowedRoute,
  ])

  if (guardState === 'denied') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface">
        <p className="text-sm text-text-muted font-medium">
          You don&apos;t have access to any pages yet. Ask your admin to grant access.
        </p>
      </div>
    )
  }

  if (guardState !== 'allowed') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface">
        <div className="mb-10">
          <Logo variant="dark" />
        </div>
        <Spinner />
        <p
          className={`
            text-sm text-text-muted font-medium
            transition-all duration-500 ease-out
            ${guardState === 'checking' ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'}
          `}
        >
          {guardState === 'redirecting' ? 'Taking you there...' : 'Getting things ready...'}
        </p>
      </div>
    )
  }

  return <>{children}</>
}