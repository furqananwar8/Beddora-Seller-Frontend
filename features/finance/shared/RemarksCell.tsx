'use client'

import { MentionText } from '@/components/mention-textarea/mentions'
import React, { useLayoutEffect, useRef, useState } from 'react'
import { formatDay } from './format'
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '@/components/dialog/Dialog'

/** Remarks clamped to two lines; a "More" link opens the full text in a small modal only when it is cut off. */
interface RemarksCellProps {
  remarks?: string | null
  /** Who wrote the remarks and when: shown in the modal. */
  author?: string | null
  date?: string | null
}

export const RemarksCell: React.FC<RemarksCellProps> = ({ remarks, author, date }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [clamped, setClamped] = useState(false)
  const [open, setOpen] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (el) setClamped(el.scrollHeight > el.clientHeight + 1)
  }, [remarks])

  if (!remarks) return <>-</>
  return (
    <div className="mx-auto max-w-[220px]">
      <div ref={ref} className="line-clamp-2 whitespace-pre-wrap break-words">
        <MentionText text={remarks} />
      </div>
      {clamped && (
        <button
          type="button"
          className="text-xs font-medium text-primary-600 hover:underline"
          onClick={(event) => {
            event.stopPropagation()
            setOpen(true)
          }}
        >
          More
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen} dismissible>
        <DialogContent className="max-w-md text-left dark:border-zinc-200 dark:bg-white" onClick={(event) => event.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="dark:text-zinc-900">Remarks</DialogTitle>
            {(author || date) && (
              <p className="text-xs text-text-muted">
                Added by <span className="font-medium text-text-primary">{author ?? 'Unknown'}</span>
                {date && ` · ${formatDay(date, 'dd MMM yyyy')}`}
              </p>
            )}
          </DialogHeader>
          <p className="mt-3 max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-surface-muted p-3 text-sm text-text-primary">{remarks}</p>
          <div className="mt-4 flex justify-end">
            <DialogClose className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-surface-muted">Close</DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
