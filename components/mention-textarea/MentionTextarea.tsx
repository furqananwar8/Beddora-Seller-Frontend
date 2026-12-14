'use client'

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Textarea, TextareaProps } from '@/design-system/inputs'
import { useAnchoredRect } from '@/hooks/useAnchoredRect'
import { useDebounce } from '@/hooks/useDebounce'
import { MentionPerson, MentionScope, useGetMentionNamesQuery, useGetMentionPeopleQuery } from '@/services/api/mentions.api'
import { cn } from '@/utils/cn'
import { CHIP, markMentions, mentionRanges } from './mentions'

interface MentionTextareaProps extends Omit<TextareaProps, 'value' | 'onChange'> {
  /** The screen the comment is on: only people who can open its records are offered. */
  scope: MentionScope
  value: string
  /** The text, and the ids of the people still @mentioned in it. */
  onChange: (value: string, mentionIds: number[]) => void
}

const labelOf = (user: MentionPerson) => user.name ?? user.email
/** The `@word` being typed right before the caret. */
const TRIGGER = /(^|\s)@([^\s@]*)$/
const LIST_HEIGHT = 208

/**
 * A textarea where typing `@` opens a list of people to mention. A mention shows as a highlighted chip and is deleted as one piece;
 * the picked people are reported as ids next to the text.
 */
export const MentionTextarea = React.forwardRef<HTMLTextAreaElement, MentionTextareaProps>(({ scope, value, onChange, className, onKeyDown, ...props }, forwardedRef) => {
  const inner = useRef<HTMLTextAreaElement | null>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const picked = useRef(new Map<number, MentionPerson>())
  const caretAfterRender = useRef<number | null>(null)
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const { data: users = [] } = useGetMentionPeopleQuery({ scope, search: useDebounce(query ?? '', 200) }, { skip: query === null })
  const listOpen = query !== null && users.length > 0
  const rect = useAnchoredRect(listOpen ? anchor : null)

  const pickedLabels = () => [...picked.current.values()].map(labelOf)
  // Names typed earlier (a saved note being edited) are chips too, not only the people picked in this session
  const { data: knownNames = [] } = useGetMentionNamesQuery(undefined, { skip: !value.includes('@') })
  const ranges = useMemo(() => mentionRanges(value, [...pickedLabels(), ...knownNames]), [value, knownNames])

  // The caret goes where the edit left it once React has drawn the new text
  useLayoutEffect(() => {
    if (caretAfterRender.current === null) return
    inner.current?.setSelectionRange(caretAfterRender.current, caretAfterRender.current)
    caretAfterRender.current = null
  }, [value])

  const setRefs = (node: HTMLTextAreaElement | null) => {
    inner.current = node
    if (typeof forwardedRef === 'function') forwardedRef(node)
    else if (forwardedRef) forwardedRef.current = node
  }

  const idOf = (label: string) => [...picked.current.values()].find((user) => labelOf(user) === label)?.id
  const emit = (text: string) => onChange(text, [...new Set(mentionRanges(text, pickedLabels()).flatMap((range) => idOf(range.label) ?? []))])

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = event.target.value
    const match = TRIGGER.exec(text.slice(0, event.target.selectionStart))
    setQuery(match ? match[2] : null)
    setActive(0)
    emit(text)
  }

  const choose = (user: MentionPerson) => {
    const caret = inner.current?.selectionStart ?? value.length
    const before = value.slice(0, caret)
    const match = TRIGGER.exec(before)
    if (!match) return
    picked.current.set(user.id, user)
    const start = before.length - match[2].length - 1
    const inserted = `@${labelOf(user)} `
    caretAfterRender.current = start + inserted.length
    setQuery(null)
    emit(`${value.slice(0, start)}${inserted}${value.slice(caret)}`)
    inner.current?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (listOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setActive((index) => (index + (event.key === 'ArrowDown' ? 1 : users.length - 1)) % users.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        choose(users[active])
        return
      }
    }
    if (event.key === 'Escape' && query !== null) {
      // Closes the list only, not the dialog around it
      event.preventDefault()
      event.stopPropagation()
      setQuery(null)
      return
    }
    // Backspace / Delete next to (or inside) a mention removes all of it, wherever the caret is in the name
    if ((event.key === 'Backspace' || event.key === 'Delete') && event.currentTarget.selectionStart === event.currentTarget.selectionEnd) {
      const caret = event.currentTarget.selectionStart
      const hit = ranges.find((range) => (event.key === 'Backspace' ? caret > range.start && caret <= range.end : caret >= range.start && caret < range.end))
      if (hit) {
        event.preventDefault()
        caretAfterRender.current = hit.start
        setQuery(null)
        // The space typed after the name goes with it, so no double space is left
        emit(value.slice(0, hit.start) + value.slice(value[hit.end] === ' ' ? hit.end + 1 : hit.end))
        return
      }
    }
    onKeyDown?.(event)
  }

  const above = rect ? rect.bottom + LIST_HEIGHT + 8 > window.innerHeight && rect.top > LIST_HEIGHT : false

  // Rendered on the body, so the dialog's edges cannot cut the list off
  const list =
    listOpen && rect
      ? createPortal(
          <ul
            role="listbox"
            style={{ position: 'fixed', left: rect.left, width: rect.width, maxHeight: LIST_HEIGHT, zIndex: 10001, ...(above ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) }}
            className="overflow-auto rounded-lg border border-border bg-surface py-1 shadow-lg"
          >
            {users.map((user, index) => (
              <li key={user.id} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  // mousedown, so the textarea keeps its caret (a click would blur it first)
                  onMouseDown={(event) => {
                    event.preventDefault()
                    choose(user)
                  }}
                  className={cn('flex w-full flex-col px-3 py-1.5 text-left text-sm hover:bg-secondary-50', index === active && 'bg-secondary-50')}
                >
                  <span className="font-medium text-text-primary">{labelOf(user)}</span>
                  {user.name && <span className="text-xs text-text-muted">{user.email}</span>}
                </button>
              </li>
            ))}
          </ul>,
          document.body
        )
      : null

  // Chips are drawn on a layer behind the (transparent) textarea, in the same font and wrapping, so they sit exactly under the names
  const layers = markMentions(value, [...pickedLabels(), ...knownNames], `${CHIP} text-transparent`)

  return (
    <div ref={setAnchor} className="relative rounded-lg bg-surface">
      <div
        ref={mirror}
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words rounded-lg border border-transparent px-3 py-2 text-transparent"
      >
        {layers}
        {'\n'}
      </div>
      <Textarea
        ref={setRefs}
        value={value}
        className={cn('relative block !bg-transparent', className)}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onScroll={(event) => mirror.current && (mirror.current.scrollTop = event.currentTarget.scrollTop)}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        {...props}
      />
      {list}
    </div>
  )
})

MentionTextarea.displayName = 'MentionTextarea'
