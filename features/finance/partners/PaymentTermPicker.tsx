'use client'

import React, { useState } from 'react'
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

/** A scrollable list of terms plus an Add control; an added term is saved for every partner. */
export const PaymentTermPicker: React.FC<PaymentTermPickerProps> = ({ value, onChange, id, error }) => {
  const { data: saved = [] } = useGetPaymentTermsQuery()
  const [addTerm, { isLoading: adding }] = useAddPaymentTermMutation()
  const toast = useApiFeedback()
  const [draft, setDraft] = useState('')
  const [draftError, setDraftError] = useState('')

  const current = value ? [Number(value)] : []
  const days = [...new Set([...PAYMENT_TERM_DAYS, ...saved, ...current])].sort((a, b) => a - b)

  const add = async () => {
    const n = Number(draft)
    if (!isValidPaymentTerm(n)) return setDraftError(`Enter whole days, 1 to ${MAX_PAYMENT_TERM_DAYS}`)
    try {
      await addTerm(n).unwrap()
    } catch (e) {
      return toast.failure(e, 'Could not save the payment term')
    }
    onChange(String(n))
    setDraft('')
    setDraftError('')
  }

  return (
    <div id={id} className="space-y-2">
      <ul role="listbox" aria-label="Payment term" className="max-h-40 overflow-y-auto rounded-md border border-border">
        {[{ days: null as number | null }, ...days.map((d) => ({ days: d }))].map(({ days: d }) => {
          const selected = (d ? String(d) : '') === value
          return (
            <li key={d ?? 'none'} role="option" aria-selected={selected}>
              <button type="button" onClick={() => onChange(d ? String(d) : '')} className={`w-full px-3 py-2 text-left text-sm ${selected ? 'bg-primary-50 font-medium text-primary-700' : 'hover:bg-secondary-50'}`}>
                {paymentTermLabel(d)}
              </button>
            </li>
          )
        })}
      </ul>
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
              add()
            }
          }}
        />
        <button type="button" disabled={adding} onClick={add} className="rounded-md border border-border px-3 text-sm font-medium hover:bg-secondary-50">
          Add
        </button>
      </div>
      {draftError && <p className="text-xs text-danger-600">{draftError}</p>}
    </div>
  )
}
