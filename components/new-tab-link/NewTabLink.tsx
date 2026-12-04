import React from 'react'
import { cn } from '@/utils/cn'
import { CopyButton } from '@/components/copy-button/CopyButton'

interface NewTabLinkProps {
  href: string
  title?: string
  className?: string
  /** Shows a copy icon after a text link (an ID, SKU or number to copy). On by default; pass false where it would crowd the cell. */
  copy?: boolean
  /** Names what is copied in the toast, e.g. "SKU". */
  copyLabel?: string
  children: React.ReactNode
}

/**
 * A link that always opens in a new browser tab and leaves the current page (and any open modal or row click handler) as it is.
 * It is a plain anchor, so it also works with middle click and "copy link".
 */
export const NewTabLink: React.FC<NewTabLinkProps> = ({ href, title = 'Opens in a new tab', className, copy = true, copyLabel = 'Text', children }) => {
  const link = (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    title={title}
    className={cn('text-primary-600 underline-offset-2 hover:underline', className)}
    onClick={(event) => {
      event.stopPropagation()
      if (window.open(href, '_blank', 'noopener,noreferrer')) event.preventDefault()
    }}
  >
    {children}
  </a>
  )
  if (!copy || (typeof children !== 'string' && typeof children !== 'number')) return link
  return (
    <span className="inline-flex items-center gap-1">
      {link}
      <CopyButton value={String(children)} label={copyLabel} />
    </span>
  )
}
