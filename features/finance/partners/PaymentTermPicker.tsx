'use client'

import React, { useState } from 'react'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { useAddPaymentTermMutation, useGetPaymentTermsQuery } from '@/services/api/finance.api'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { MAX_PAYMENT_TERM_DAYS, PAYMENT_TERM_DAYS, isValidPaymentTerm, paymentTermLabel } from '../shared/paymentTerm'
import { fieldClass } from '../shared/FormField'

interface PaymentTermPickerProps {
  /** Days as a string; '' is no term. */
  value: string
  onChange: (value: string) => void
  id?: string
  error?: string
}

interface TermOption {
  days: number | null
}

/** The dropdown's footer: type a custom number of days; Add saves it for every partner, picks it and closes the menu. */
const AddTerm: React.FC<{ onAdded: (days: number) => void; close: () => void; error?: string }> = ({ onAdded, close, error }) => {
  const [addTerm, { isLoading }] = useAddPaymentTermMutation()
  const toast = useApiFeedback()
  const [draft, setDraft] = useState('')
  const [draftError, setDraftError] = useState('')

  const add = async () => {
    const n = Number(draft)
    if (!isValidPaymentTerm(n)) return setDraftError(`Enter whole days, 1 to ${MAX_PAYMENT_TERM_DAYS}`)
    try {
      await addTerm(n).unwrap()
    } catch (e) {
      return toast.failure(e, 'Could not save the payment term')
    }
    onAdded(n)
    setDraft('')
    setDraftError('')
    close()
  }

  return (
    <div className="space-y-1 p-2">
      <div className="flex gap-2">
        <input
          type="number"
          min={1}
          max={MAX_PAYMENT_TERM_DAYS}
          value={draft}
          placeholder="Custom days"
          aria-label="Custom payment term in days"
          className={fieldClass(draftError || error)}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void add()
            }
            // Typing here must not drive the list's arrow-key and Enter handling
            e.stopPropagation()
          }}
        />
        <button type="button" disabled={isLoading} onClick={() => void add()} className="rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary-50">
          Add
        </button>
      </div>
      {draftError && <p className="text-xs text-danger-600">{draftError}</p>}
    </div>
  )
}

/** A payment term dropdown (closes on pick) with a custom-days Add in its footer; an added term is saved for every partner. */
export const PaymentTermPicker: React.FC<PaymentTermPickerProps> = ({ value, onChange, id, error }) => {
  const { data: saved = [] } = useGetPaymentTermsQuery()

  const current = value ? [Number(value)] : []
  const days = [...new Set([...PAYMENT_TERM_DAYS, ...saved, ...current])].sort((a, b) => a - b)
  const options: TermOption[] = [{ days: null }, ...days.map((d) => ({ days: d }))]
  const picked = options.find((option) => (option.days ? String(option.days) : '') === value) ?? options[0]

  return (
    <SearchableSelect<TermOption>
      id={id}
      ariaLabel="Payment term"
      options={options}
      getKey={(option) => option.days ?? 'none'}
      getLabel={(option) => paymentTermLabel(option.days)}
      value={picked}
      onChange={(option) => onChange(option.days ? String(option.days) : '')}
      searchable={false}
      listClassName="max-h-48"
      error={error}
      footer={(close) => <AddTerm onAdded={(n) => onChange(String(n))} close={close} error={error} />}
    />
  )
}
