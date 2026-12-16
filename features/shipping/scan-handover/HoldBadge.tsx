'use client'

import React, { useEffect, useState } from 'react'
import type { OrderHold } from '@/services/api/scanHandover.api'

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** "Being grouped by X" with the countdown to when the order frees up; at zero it says so, as the order stays locked until X closes their modal. */
export const HoldBadge: React.FC<{ hold: OrderHold }> = ({ hold }) => {
  const [left, setLeft] = useState(hold.expiresInSec)
  useEffect(() => {
    setLeft(hold.expiresInSec)
    const timer = setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000)
    return () => clearInterval(timer)
  }, [hold.expiresInSec])

  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-secondary-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-white">
      🔒 {hold.mine ? 'Held by you' : `Being grouped by ${hold.by}`} · {left > 0 ? `free in ${clock(left)}` : 'finishing up'}
    </span>
  )
}
