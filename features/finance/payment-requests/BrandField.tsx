'use client'

import React from 'react'
import type { ProductPlatform } from '@/services/api/procurement.api'
import { PlatformRadio } from '@/features/procurement/products/PlatformRadio'
import { FormField } from '../shared/FormField'

interface BrandFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** The PO or purchase invoice decides the brand: shown, not editable. */
  lockedBy?: string | null
  error?: string
  /** Sample and container requests may go without one. */
  required?: boolean
}

/** The brand a payment is for, on its own row as the product form's three brand buttons: picked by hand, or read-only when the PO / purchase invoice it pays decides it. Shared by the single and batch forms. */
export const BrandField: React.FC<BrandFieldProps> = ({ id, value, onChange, lockedBy = null, error, required = true }) => (
  <FormField label="Brand" htmlFor={id} required={required} error={error} hint={lockedBy ? `Set by ${lockedBy}` : undefined} className="col-span-full">
    <PlatformRadio id={id} value={value as ProductPlatform | ''} onChange={onChange} disabled={lockedBy !== null} />
  </FormField>
)
