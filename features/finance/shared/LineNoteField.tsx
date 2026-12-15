'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { MentionTextarea } from '@/components/mention-textarea/MentionTextarea'
import { Modal } from '@/design-system/modals'
import { FormField } from './FormField'

export const MAX_NOTE_LENGTH = 500

/** Focuses the box with the caret after the text; `autoFocus` alone leaves it at the start. */
const caretAtEnd = (box: HTMLTextAreaElement | null) => {
  if (!box) return
  box.focus()
  box.setSelectionRange(box.value.length, box.value.length)
}

interface LineNoteFieldProps {
  id: string
  /** The saved note ('' for none). */
  value: string
  error?: string
  onChange: (note: string) => void
}

/** The optional description on one amount row: a button that opens a dialog to write it ("+ Add"), and to read or change it once written ("Show description"). Shared by the request form and the batch form. */
export const LineNoteField: React.FC<LineNoteFieldProps> = ({ id, value, error, onChange }) => {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const note = value.trim()

  const openDialog = () => {
    setDraft(value)
    setOpen(true)
  }
  const save = () => {
    onChange(draft.trim())
    setOpen(false)
  }

  return (
    <FormField label="Description" labelClassName="sm:sr-only" htmlFor={id} error={error}>
      <Button id={id} type="button" variant="outline" className="h-auto min-h-[var(--ds-control-height)] w-full justify-start rounded-lg text-base" onClick={openDialog}>
        <span className={note ? undefined : 'text-text-muted'}>{note ? 'Show description' : '+ Add'}</span>
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={note ? 'Description' : 'Add description'} size="md">
        <MentionTextarea scope="payment-request" ref={caretAtEnd} rows={4} maxLength={MAX_NOTE_LENGTH} className="rounded-lg" placeholder="What this amount is for (optional). Type @ to mention someone." value={draft} onChange={setDraft} />
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={save}>
            Save description
          </Button>
        </div>
      </Modal>
    </FormField>
  )
}
