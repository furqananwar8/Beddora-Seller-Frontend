import { useEffect, useRef } from 'react'
import { useClaimHandoverOrdersMutation, useReleaseHandoverOrdersMutation, type OrderRef } from '@/services/api/scanHandover.api'

const HEARTBEAT_MS = 30_000

/** Keeps the orders held while the component is mounted and lets them go when it unmounts (a vanished browser just stops renewing). */
export function useOrderHold(orders: OrderRef[]): void {
  const [claim] = useClaimHandoverOrdersMutation()
  const [release] = useReleaseHandoverOrdersMutation()
  const refs = useRef(orders.map(({ market, orderId }) => ({ market, orderId })))

  useEffect(() => {
    const timer = setInterval(() => void claim({ orders: refs.current }), HEARTBEAT_MS)
    return () => {
      clearInterval(timer)
      void release({ orders: refs.current })
    }
  }, [claim, release])
}
