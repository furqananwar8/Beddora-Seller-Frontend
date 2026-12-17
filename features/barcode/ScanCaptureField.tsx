'use client'

import React, { useEffect, useRef } from 'react'
import { ScanFieldSource } from './scanner/ScanFieldSource'
import type { ScanEvent } from './scanner/types'
import { useStickyFocus } from './useStickyFocus'

/**
 * An invisible, focused input that catches a handheld scanner's code (Zebra DataWedge types it into the focused field).
 * Mount it only while a screen wants a scan: it keeps focus, hides the on-screen keyboard and hands each code to `onScan`.
 */
export const ScanCaptureField: React.FC<{ onScan: (scan: ScanEvent) => void }> = ({ onScan }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const handler = useRef(onScan)
  handler.current = onScan

  useStickyFocus(inputRef, true)
  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    const source = new ScanFieldSource(input)
    source.start((scan) => handler.current(scan))
    return () => source.stop()
  }, [])

  return <input ref={inputRef} className="sr-only" aria-label="Handheld scanner" inputMode="none" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} tabIndex={-1} />
}
