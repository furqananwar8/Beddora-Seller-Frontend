'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { Modal } from '@/design-system/modals'
import { cn } from '@/utils/cn'

export interface PreviewItem {
  label: string
  /** When set, the entry opens this page in a new tab. */
  href?: string
  /** A figure that goes with the entry (units of a SKU): shown beside it in the modal, after "×" in the cell. */
  value?: string
}

interface NamesPreviewProps {
  items: ReadonlyArray<PreviewItem>
  /** What the items are, for the modal's title ("Suppliers"). */
  title: string
  /** How many show in the cell before the rest go behind the button. */
  max?: number
  itemClassName?: string
  /** Pinned under the scrolling list in the modal, for items that carry a `value`. */
  total?: string
}

const Entry: React.FC<{ item: PreviewItem }> = ({ item }) =>
  item.href ? (
    <Link href={item.href} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline-offset-2 hover:underline">
      {item.label}
    </Link>
  ) : (
    <>{item.label}</>
  )

/** A short list in a table cell: the first few one per line, the rest behind a "Show N more" button that opens them all, so the column never grows. */
export const NamesPreview: React.FC<NamesPreviewProps> = ({ items, title, max = 3, itemClassName, total }) => {
  const [open, setOpen] = useState(false)
  if (items.length === 0) return <span>—</span>
  const extra = items.length - max
  const valued = items.some((item) => item.value !== undefined)
  return (
    <>
      <div className="flex flex-col items-center gap-0.5">
        {items.slice(0, max).map((item, index) => (
          <span key={`${item.label}-${index}`} className={cn('max-w-full break-words', itemClassName)}>
            <Entry item={item} />
            {item.value !== undefined && ` × ${item.value}`}
          </span>
        ))}
        {extra > 0 && (
          <button type="button" className="w-fit text-xs font-medium text-primary-600 underline underline-offset-2 hover:text-primary-700" onClick={() => setOpen(true)}>
            Show {extra} more
          </button>
        )}
      </div>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={`${title} (${items.length})`} size="md" closeOnBackdropClick closeOnEscape>
        {valued ? (
          <div className={cn('text-sm', itemClassName)}>
            <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto">
              {items.map((item, index) => (
                <li key={`${item.label}-${index}`} className="flex items-baseline justify-between gap-4 py-1.5">
                  <span className="min-w-0 break-all">
                    <Entry item={item} />
                  </span>
                  <span className="shrink-0 tabular-nums">{item.value}</span>
                </li>
              ))}
            </ul>
            {total !== undefined && (
              <div className="flex items-baseline justify-between gap-4 border-t border-border-strong pt-2 font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{total}</span>
              </div>
            )}
          </div>
        ) : (
          <ul className={cn('grid max-h-[60vh] grid-cols-2 gap-x-4 gap-y-2 overflow-y-auto text-sm sm:grid-cols-3', itemClassName)}>
            {items.map((item, index) => (
              <li key={`${item.label}-${index}`} className="min-w-0 break-words">
                <Entry item={item} />
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  )
}
