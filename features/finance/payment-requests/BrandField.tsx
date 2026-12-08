'use client'

import React from 'react'
import { Select } from '@/design-system/inputs'
import { PLATFORMS } from '@/features/procurement/purchase-orders/PoDetailsSections'
import { FormField } from '../shared/FormField'
import { SelectShell } from '../shared/SelectShell'

interface BrandFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  id: string
  value: string
  onChange: (value: string) => void
  /** The PO or purchase invoice decides the brand: shown, not editable. */
  lockedBy?: string | null
  error?: string
  /** Sample and container requests may go without one. */
  required?: boolean
}

/** The brand a payment is for: picked by hand, or read-only when the PO / purchase invoice it pays decides it. Shared by the single and batch forms. */
export const BrandField: React.FC<BrandFieldProps> = ({ id, value, onChange, lockedBy = null, error, required = true, ...rest }) => (
  <FormField label="Brand" htmlFor={id} required={required} error={error} hint={lockedBy ? `Set by ${lockedBy}` : undefined}>
    <SelectShell>
      <Select
        {...rest}
        id={id}
        className="appearance-none rounded-lg pr-9"
        options={[{ value: '', label: 'Select' }, ...PLATFORMS]}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={lockedBy !== null}
        error={error}
      />
    </SelectShell>
  </FormField>
)
