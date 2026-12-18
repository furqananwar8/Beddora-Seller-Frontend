import { useCallback, useEffect, useRef, useState } from 'react'
import { useApiFeedback, apiErrorMessage } from '@/hooks/useApiFeedback'
import { useScanClaim } from '@/features/barcode/useScanClaim'
import { useClearHandoverTrackingMutation, useScanHandoverTrackingMutation, type ReadyHandoverOrder } from '@/services/api/scanHandover.api'
import { orderKey } from './OrderLinks'

/** How long the scanner may stay silent before the user is offered another try or typing it in. */
export const SCAN_TIMEOUT_MS = 30_000

export type ScanPhase = 'idle' | 'armed' | 'saving'
export type ScanNotice = { kind: 'error' | 'timeout'; text: string }

/**
 * The scanning flow of the handover modal: which order is open, the tracking each has, and the scanner state.
 * The scanner is claimed only while armed, so nothing listens (or holds focus) in the background.
 */
export function useTrackingScan(orders: ReadyHandoverOrder[], onRejected?: () => void) {
  const [active, setActive] = useState(0)
  const [phase, setPhase] = useState<ScanPhase>('idle')
  const [notice, setNotice] = useState<ScanNotice | null>(null)
  const [trackings, setTrackings] = useState<Record<string, string>>(() => Object.fromEntries(orders.filter((o) => o.trackingNumber).map((o) => [orderKey(o), o.trackingNumber!])))
  // Saved during this session: what "Undo them" takes off again
  const [savedHere, setSavedHere] = useState<string[]>([])
  const [scanTracking] = useScanHandoverTrackingMutation()
  const [clearTracking] = useClearHandoverTrackingMutation()
  const { failure } = useApiFeedback()
  const timer = useRef<ReturnType<typeof setTimeout>>()

  // Orders can drop out of the list (someone else took them), so the open tab is clamped
  const at = Math.min(active, orders.length - 1)
  const current = orders[at]
  const tracked = orders.filter((order) => trackings[orderKey(order)]).length
  const allTracked = tracked === orders.length

  const disarm = useCallback(() => {
    clearTimeout(timer.current)
    setPhase('idle')
  }, [])

  const arm = useCallback(() => {
    clearTimeout(timer.current)
    setNotice(null)
    setPhase('armed')
    timer.current = setTimeout(() => {
      setPhase('idle')
      setNotice({ kind: 'timeout', text: 'No scan received' })
    }, SCAN_TIMEOUT_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const submit = useCallback(
    async (code: string) => {
      const order = orders[at]
      clearTimeout(timer.current)
      setPhase('saving')
      try {
        const saved = await scanTracking({ market: order.market, orderId: order.orderId, code }).unwrap()
        const next = { ...trackings, [orderKey(order)]: saved.trackingNumber }
        setTrackings(next)
        setSavedHere((list) => [...new Set([...list, orderKey(order)])])
        // The next order opens already armed: the user just pulls the trigger again
        const following = orders.findIndex((candidate, index) => index > at && !next[orderKey(candidate)])
        const target = following >= 0 ? following : orders.findIndex((candidate) => !next[orderKey(candidate)])
        if (target >= 0) {
          setActive(target)
          arm()
        } else {
          disarm()
        }
      } catch (error) {
        // arm() clears the notice, so it runs first or the error would never be shown
        arm()
        setNotice({ kind: 'error', text: apiErrorMessage(error, 'Could not save the tracking') })
        // 409: another user holds this order, so the modal re-checks all holds and drops what is lost
        if ((error as { status?: number }).status === 409) onRejected?.()
      }
    },
    [at, orders, scanTracking, trackings, arm, disarm, onRejected]
  )

  useScanClaim(phase !== 'idle', (scan) => {
    if (phase === 'armed') void submit(scan.barcode)
  })

  const select = (index: number) => {
    disarm()
    setNotice(null)
    setActive(index)
  }

  /** Takes the tracking off the order again (Cancel scan). */
  const cancelScan = async () => {
    try {
      await clearTracking({ orders: [current] }).unwrap()
      setTrackings(({ [orderKey(current)]: _removed, ...rest }) => rest)
      setSavedHere((list) => list.filter((key) => key !== orderKey(current)))
    } catch (error) {
      failure(error, 'Could not cancel the scan')
    }
  }

  /** Undoes every tracking saved in this session (closing the modal with "Undo them"). */
  const undoSaved = async () => {
    const refs = orders.filter((order) => savedHere.includes(orderKey(order)))
    if (refs.length) await clearTracking({ orders: refs }).unwrap()
  }

  return { active: at, current, phase, notice, trackings, tracked, allTracked, savedHere, select, arm, disarm, submit, cancelScan, undoSaved }
}
