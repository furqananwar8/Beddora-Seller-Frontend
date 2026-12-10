'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAppSelector } from '@/store/hooks'
import { getRedirectRoute } from '@/lib/route-permissions'

/**
 * Dashboard index – redirects to the user's first accessible screen (Profit Dashboard when allowed)
 */
export default function DashboardPage() {
  const router = useRouter()
  const rules = useAppSelector((state) => state.permissions.rules)

  useEffect(() => {
    const target = getRedirectRoute(rules)
    if (target) router.replace(target)
  }, [router, rules])

  return null
}
