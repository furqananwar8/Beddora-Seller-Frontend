'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { fieldClass } from '@/components/form-field/FormField'
import { Modal } from '@/design-system/modals'
import { cn } from '@/utils/cn'

export interface PreviewItem {
  label: string
  /** When set, the entry opens this page in a new tab. */
  href?: string
  /** Units beside the label ("SKU × 400"). The modal then lists them in a table with a total. */
  quantity?: number
  /** A second figure beside the units ("7.55"); shown when the list has an `extraHeader`. */
  extra?: string
}

const units = (value: number) => value.toLocaleString('en-CA')

interface NamesPreviewProps {
  items: ReadonlyArray<PreviewItem>
  /** What the items are, for the modal's title ("Suppliers"). */
  title: string
  /** How many show in the cell before the rest go behind the button. */
  max?: number
  itemClassName?: string
  /** The name column's heading in the modal table ("SKU" by default). */
  itemHeader?: string
  /** Heading for a column of each item's `extra` figure, e.g. "Landed / unit". */
  extraHeader?: string
}

const Entry: React.FC<{ item: PreviewItem }> = ({ item }) =>
  item.href ? (
    <Link href={item.href} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline-offset-2 hover:underline">
      {item.label}
    </Link>
  ) : (
    <>
      {item.label}
      {item.quantity !== undefined && ` × ${units(item.quantity)}`}
    </>
  )

/** A SKU / Units table that scrolls inside its box while the header row and the total stay in view. Search shows once the list is long. */
const QuantityTable: React.FC<{ items: ReadonlyArray<PreviewItem>; itemClassName?: string; itemHeader: string; extraHeader?: string }> = ({ items, itemClassName, itemHeader, extraHeader }) => {
  const [search, setSearch] = useState('')
  const term = search.trim().toLowerCase()
  const shown = term ? items.filter((item) => item.label.toLowerCase().includes(term)) : items
  const total = items.reduce((sum, item) => sum + (item.quantity ?? 0), 0)
  return (
    <div className="space-y-3">
      <p className="text-sm text-text-muted">{units(total)} units in total</p>
      {items.length > 8 && <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${itemHeader}…`} aria-label={`Search ${itemHeader}`} className={fieldClass()} />}
      <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-text-muted">{itemHeader}</th>
              <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-text-muted">Units</th>
              {extraHeader && <th className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-text-muted">{extraHeader}</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((item, index) => (
              <tr key={`${item.label}-${index}`}>
                <td className={cn('break-all border-b border-border/50 px-3 py-1.5', itemClassName)}>{item.href ? <Entry item={{ ...item, quantity: undefined }} /> : item.label}</td>
                <td className="border-b border-border/50 px-3 py-1.5 text-right font-semibold tabular-nums">{units(item.quantity ?? 0)}</td>
                {extraHeader && <td className="border-b border-border/50 px-3 py-1.5 text-right tabular-nums">{item.extra ?? '—'}</td>}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={extraHeader ? 3 : 2} className="px-3 py-4 text-center text-text-muted">
                  No {itemHeader} matches
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky bottom-0 z-10 border-t border-border bg-surface px-3 py-2 font-semibold">Total</td>
              <td className="sticky bottom-0 z-10 border-t border-border bg-surface px-3 py-2 text-right font-semibold tabular-nums">{units(total)}</td>
              {extraHeader && <td className="sticky bottom-0 z-10 border-t border-border bg-surface" />}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

/** A short list in a table cell: the first few one per line, the rest behind a "Show N more" button that opens them all, so the column never grows. */
export const NamesPreview: React.FC<NamesPreviewProps> = ({ items, title, max = 3, itemClassName, itemHeader = 'SKU', extraHeader }) => {
  const [open, setOpen] = useState(false)
  if (items.length === 0) return <span>—</span>
  const extra = items.length - max
  return (
    <>
      <div className="flex flex-col items-center gap-0.5">
        {items.slice(0, max).map((item, index) => (
          <span key={`${item.label}-${index}`} className={cn('max-w-full break-words', itemClassName)}>
            <Entry item={item} />
          </span>
        ))}
        {extra > 0 && (
          <button type="button" className="w-fit text-xs font-medium text-primary-600 underline underline-offset-2 hover:text-primary-700" onClick={() => setOpen(true)}>
            Show {extra} more
          </button>
        )}
      </div>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={`${title} (${items.length})`} size={items.some((item) => item.quantity !== undefined) ? 'lg' : 'md'} closeOnBackdropClick closeOnEscape>
        {items.some((item) => item.quantity !== undefined) ? (
          <QuantityTable items={items} itemClassName={itemClassName} itemHeader={itemHeader} extraHeader={extraHeader} />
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
