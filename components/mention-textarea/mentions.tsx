import React, { useState } from 'react'
import { useGetMentionNamesQuery } from '@/services/api/mentions.api'

export interface MentionRange {
  start: number
  end: number
  label: string
}

/** Where each name is mentioned as a whole `@Name`; a name that was edited is no longer a mention. Longest names first, so "@Ann Lee" is not read as "@Ann". */
export function mentionRanges(text: string, labels: string[]): MentionRange[] {
  const found: MentionRange[] = []
  for (const label of [...new Set(labels)].sort((a, b) => b.length - a.length)) {
    const token = `@${label}`
    for (let at = text.indexOf(token); at !== -1; at = text.indexOf(token, at + 1)) {
      const end = at + token.length
      const standsAlone = (at === 0 || /\s/.test(text[at - 1])) && (end === text.length || !/\w/.test(text[end]))
      if (standsAlone && !found.some((range) => at < range.end && end > range.start)) found.push({ start: at, end, label })
    }
  }
  return found.sort((a, b) => a.start - b.start)
}

/** The text split into pieces, with each mention wrapped in a `<mark>` of the given look. */
export function markMentions(text: string, labels: string[], markClass: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  let cursor = 0
  mentionRanges(text, labels).forEach((range) => {
    parts.push(text.slice(cursor, range.start), <mark key={range.start} className={markClass}>{text.slice(range.start, range.end)}</mark>)
    cursor = range.end
  })
  parts.push(text.slice(cursor))
  return parts
}

/** The chip's background; the text colour is set where it is drawn. */
export const CHIP = 'rounded bg-blue-100'

/** The text with each `@Name` of a known person drawn as a chip. */
export const MentionText: React.FC<{ text: string | null | undefined }> = ({ text }) => {
  const comment = text ?? ''
  const { data: names } = useGetMentionNamesQuery(undefined, { skip: !comment.includes('@') })
  return <>{names?.length ? markMentions(comment, names, `${CHIP} px-0.5 font-medium text-blue-900`) : comment}</>
}

/** The text of a comment box and the ids of the people mentioned in it, ready to spread onto a `MentionTextarea` (`{...input.bind}`). */
export function useMentionInput(initial = '') {
  const [value, setValue] = useState(initial)
  const [ids, setIds] = useState<number[]>([])
  return {
    value,
    ids,
    bind: { value, onChange: (text: string, mentionIds: number[]) => (setValue(text), setIds(mentionIds)) },
    reset: () => (setValue(''), setIds([])),
  }
}
