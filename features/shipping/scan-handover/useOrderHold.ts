import { useCallback, useEffect, useRef } from 'react'
import { useClaimHandoverOrdersMutation, useReleaseHandoverOrdersMutation, type ClaimResult, type OrderRef } from '@/services/api/scanHandover.api'

const HEARTBEAT_MS = 30_000

/**
 * Keeps the orders held while the component is mounted and lets them go when it unmounts (a vanished browser just stops renewing).
 * An order someone else took meanwhile comes back through `onLost`. `check` renews right away: on waking the tab, and after a rejected scan.
 */
export function useOrderHold(orders: OrderRef[], onLost: (busy: ClaimResult['busy']) => void): () => Promise<void> {
  const [claim] = useClaimHandoverOrdersMutation()
  const [release] = useReleaseHandoverOrdersMutation()
  const refs = useRef<OrderRef[]>([])
  refs.current = orders.map(({ market, orderId }) => ({ market, orderId }))
  const lost = useRef(onLost)
  lost.current = onLost

  const check = useCallback(async () => {
    if (!refs.current.length) return
    const { busy } = await claim({ orders: refs.current }).unwrap().catch(() => ({ busy: [] as ClaimResult['busy'] }))
    if (busy.length) lost.current(busy)
  }, [claim])

  useEffect(() => {
    const timer = setInterval(() => void check(), HEARTBEAT_MS)
    const wake = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', wake)
      void release({ orders: refs.current })
    }
  }, [check, release])

  return check
}
