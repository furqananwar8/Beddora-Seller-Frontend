'use client'

import React from 'react'
import { Copy } from 'lucide-react'
import { useApiFeedback } from '@/hooks/useApiFeedback'

/** A small icon button that copies `value` to the clipboard and says so. `label` names it for the toast and screen readers (e.g. "ASIN"). */
export const CopyButton: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const { success, info } = useApiFeedback()
  const copy = (event: React.MouseEvent) => {
    event.stopPropagation()
    void navigator.clipboard.writeText(value).then(
      () => success(`${label} copied`),
      () => info(`Copy is blocked by the browser; select the ${label} instead`)
    )
  }
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="shrink-0 rounded p-0.5 text-text-muted hover:bg-secondary-100 hover:text-text-primary">
      <Copy className="h-3.5 w-3.5" aria-hidden />
    </button>
  )
}
