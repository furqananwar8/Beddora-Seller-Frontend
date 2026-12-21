'use client'

import React from 'react'
import { Control, Controller, FieldErrors, UseFormRegister, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards/Card'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { PhoneField } from '@/components/phone-field/PhoneField'
import { FormAddressFields } from '@/components/address-fields/FormAddressFields'
import type { PartnerType } from '@/services/api/finance.api'
import { FormField, fieldClass, selectClass } from '../shared/FormField'
import { SelectShell } from '../shared/SelectShell'
import { PARTNER_TYPE_OPTIONS, type PartnerFormValues } from './partnerSchema'
import { CURRENCIES } from '../shared/currency'
import { PaymentTermPicker } from './PaymentTermPicker'

interface BasicDetailsSectionProps {
  register: UseFormRegister<PartnerFormValues>
  control: Control<PartnerFormValues>
  errors: FieldErrors<PartnerFormValues>
  similarNames: string[]
  /** Partners pick a type; customers have none. */
  showType?: boolean
  noun?: string
  /** A saved partner's type and currency are shown but fixed, unless the account may change them. */
  locked?: boolean
}

const LOCKED_HINT = 'Fixed once the partner is created'

export const BasicDetailsSection: React.FC<BasicDetailsSectionProps> = ({ register, control, errors, similarNames, locked = false, showType = true, noun = 'partner' }) => {
  const country = useWatch({ control, name: 'country' })
  return (
  <Card>
    <CardHeader>
      <CardTitle>Basic details</CardTitle>
    </CardHeader>
    <CardContent className="grid gap-4 sm:grid-cols-2">
      <FormField
        label="Name"
        htmlFor="partner-name"
        required
        error={errors.name?.message}
        hint={
          similarNames.length > 0 ? (
            <span className="text-warning-700">A similar {noun} already exists: {similarNames.join(', ')}. Check it is not a duplicate.</span>
          ) : undefined
        }
      >
        <input id="partner-name" autoComplete="off" className={fieldClass(errors.name?.message)} {...register('name')} />
      </FormField>

      {showType && (
        <FormField label="Type" required error={errors.type?.message} hint={locked ? LOCKED_HINT : 'Vendor = services (brokers, terminals) · Supplier = goods & freight'}>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <SegmentedToggle<PartnerType> ariaLabel="Partner type" value={field.value} onChange={field.onChange} options={PARTNER_TYPE_OPTIONS} disabled={locked} />
            )}
          />
        </FormField>
      )}

      <FormField label="Contact name" htmlFor="partner-contact" error={errors.contactName?.message} hint="Prefilled on purchase orders; a PO can change it for itself only">
        <input id="partner-contact" autoComplete="off" className={fieldClass(errors.contactName?.message)} {...register('contactName')} />
      </FormField>

      <FormField label="Email" htmlFor="partner-email" error={errors.email?.message}>
        <input id="partner-email" type="email" autoComplete="off" className={fieldClass(errors.email?.message)} {...register('email')} />
      </FormField>

      <FormAddressFields control={control} errors={errors} idPrefix="partner" />

      <FormField label="Street address" htmlFor="partner-address" error={errors.address?.message} className="sm:col-span-2">
        <input id="partner-address" autoComplete="off" className={fieldClass(errors.address?.message)} {...register('address')} />
      </FormField>

      <FormField label="Phone" htmlFor="partner-phone-number" error={errors.phone?.message as string | undefined} hint="The calling code follows the country above">
        <Controller control={control} name="phone" render={({ field }) => <PhoneField idPrefix="partner-phone" value={field.value} onChange={field.onChange} country={country} error={errors.phone?.message as string | undefined} />} />
      </FormField>

      <FormField label="Currency" htmlFor="partner-currency" required error={errors.currency?.message} hint={locked ? LOCKED_HINT : undefined}>
        <SelectShell>
          <select id="partner-currency" disabled={locked} className={selectClass(errors.currency?.message)} {...register('currency')}>
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </SelectShell>
      </FormField>

      <FormField label="Payment term" htmlFor="partner-payment-term" error={errors.paymentTermDays?.message} hint="Sets a payment request's due date from its invoice date">
        <Controller control={control} name="paymentTermDays" render={({ field }) => <PaymentTermPicker id="partner-payment-term" value={field.value} onChange={field.onChange} error={errors.paymentTermDays?.message} />} />
      </FormField>
    </CardContent>
  </Card>
  )
}
