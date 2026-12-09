import React from 'react'
import { cn } from '@/utils/cn'
import type { ImportStatus } from './types'

const STEPS = ['Upload orders', 'SKU mapping', 'Review', 'Create orders'] as const

/** The step each saved status sits on; the screen is a function of the server's status, so it always matches what was left. */
const ACTIVE: Record<ImportStatus | 'NONE', number> = { NONE: 0, PARSING: 0, FAILED: 0, NEEDS_MAPPING: 1, REVIEW: 2, CREATING: 3, DONE: 4 }

export const ImportSteps: React.FC<{ status: ImportStatus | 'NONE'; skipMapping?: boolean }> = ({ status, skipMapping }) => {
  const active = ACTIVE[status]
  const steps = STEPS.map((label, index) => ({ label, index })).filter(({ index }) => !(skipMapping && index === 1))
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Import progress">
      {steps.map(({ label, index }, position) => {
        const done = index < active
        const current = index === active
        const failed = current && status === 'FAILED'
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            className={cn(
              'flex min-w-[8rem] flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-sm',
              failed ? 'border-danger-300 bg-danger-50 text-danger-700' : current ? 'border-primary-600 bg-primary-600 text-text-inverse' : done ? 'border-success-200 bg-success-50 text-success-700' : 'border-border bg-surface text-text-muted'
            )}
          >
            <span className="font-semibold">{done ? '✓' : position + 1}</span>
            {label}
          </li>
        )
      })}
    </ol>
  )
}
