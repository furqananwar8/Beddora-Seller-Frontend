import { useEffect, useRef } from 'react'
import { useBarcodeScanner } from './BarcodeScannerProvider'
import type { ScanEvent } from './scanner/types'

/**
 * While `active`, the scanner's codes go to `onScan` instead of being saved as barcode scans. There is no input to focus:
 * the app-wide scanner listener already hears the scanner wherever the user clicks.
 */
export function useScanClaim(active: boolean, onScan: (scan: ScanEvent) => void): void {
  const { claimScans } = useBarcodeScanner()
  const handler = useRef(onScan)
  handler.current = onScan
  useEffect(() => (active ? claimScans((scan) => handler.current(scan)) : undefined), [active, claimScans])
}
