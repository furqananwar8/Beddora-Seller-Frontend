'use client'

import React from 'react'
import { Control, FieldErrors, useController } from 'react-hook-form'
import { AddressFields, type AddressValue } from './AddressFields'

interface FormAddressFieldsProps<T extends AddressValue> {
  control: Control<T>
  errors: FieldErrors<T>
  idPrefix: string
  disabled?: boolean
}

/** Binds a react-hook-form form's country, province, city and postal code to the shared cascading address fields. */
export function FormAddressFields<T extends AddressValue>({ control, errors, idPrefix, disabled }: FormAddressFieldsProps<T>) {
  // The form is generic over its own values; these four keys are all this component reads
  const address = control as unknown as Control<AddressValue>
  const problems = errors as FieldErrors<AddressValue>
  const country = useController({ control: address, name: 'country' })
  const province = useController({ control: address, name: 'province' })
  const city = useController({ control: address, name: 'city' })
  const postalCode = useController({ control: address, name: 'postalCode' })

  const value: AddressValue = { country: country.field.value, province: province.field.value, city: city.field.value, postalCode: postalCode.field.value }
  const onChange = (next: AddressValue) => {
    if (next.country !== value.country) country.field.onChange(next.country)
    if (next.province !== value.province) province.field.onChange(next.province)
    if (next.city !== value.city) city.field.onChange(next.city)
    if (next.postalCode !== value.postalCode) postalCode.field.onChange(next.postalCode)
  }

  return (
    <AddressFields
      idPrefix={idPrefix}
      value={value}
      onChange={onChange}
      disabled={disabled}
      errors={{ country: problems.country?.message, province: problems.province?.message, city: problems.city?.message, postalCode: problems.postalCode?.message }}
    />
  )
}
