'use client'

import React, { useState } from 'react'
import { Controller, UseFormReturn, useWatch } from 'react-hook-form'
import { FormAddressFields } from '@/components/address-fields/FormAddressFields'
import { FormField, fieldClass, selectClass } from '@/components/form-field/FormField'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards/Card'
import { SelectShell } from '@/features/finance/shared/SelectShell'
import { CURRENCIES } from '@/features/finance/shared/currency'
import { WarehouseSelect, warehouseAddress } from '@/features/procurement/shared/WarehouseSelect'
import { useGetCustomerOptionsQuery, type PartnerOption } from '@/services/api/finance.api'
import { useGetPoWarehousesQuery } from '@/services/api/procurement.api'
import { useDebounce } from '@/utils/debounce'
import { DISPATCH_TYPE_OPTIONS, forwardStatuses, DISPATCH_STATUS_META } from './dispatchMeta'
import type { DispatchFormValues } from './dispatchSchema'
import type { DispatchStatus } from '@/services/api/stockDispatch.api'

interface SectionProps {
  form: UseFormReturn<DispatchFormValues>
  readOnly: boolean
}

/** The customer dropdown: server-searched, shows the saved customer by its name until the list arrives. */
const CustomerField: React.FC<SectionProps & { savedName?: string }> = ({ form, readOnly, savedName }) => {
  const { control, setValue, formState: { errors } } = form
  const picked = useWatch({ control, name: 'customerId' })
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 250)
  const { data: customers = [], isFetching } = useGetCustomerOptionsQuery(debounced)
  // A customer picked from a search that has since changed stays shown
  const [chosen, setChosen] = useState<PartnerOption | null>(null)
  const selected = chosen?.id === Number(picked) ? chosen : (customers.find((customer) => String(customer.id) === picked) ?? (picked && savedName ? ({ id: Number(picked), name: savedName } as PartnerOption) : null))

  // Picking a customer fills the destination and the currency from its profile; both stay editable
  const pick = (customer: PartnerOption) => {
    setChosen(customer)
    setValue('customerId', String(customer.id), { shouldDirty: true, shouldValidate: true })
    setValue('currency', customer.currency, { shouldDirty: true })
    setValue('country', customer.country ?? '', { shouldDirty: true })
    setValue('province', customer.province ?? '', { shouldDirty: true })
    setValue('city', customer.city ?? '', { shouldDirty: true })
    setValue('postalCode', customer.postalCode ?? '', { shouldDirty: true })
    setValue('address', customer.address ?? '', { shouldDirty: true })
  }

  return (
    <FormField label="Customer" htmlFor="dispatch-customer" required error={errors.customerId?.message} hint="Customers are kept under Finance › Customers">
      <SearchableSelect<PartnerOption>
        id="dispatch-customer"
        value={selected}
        onChange={pick}
        options={customers}
        getKey={(customer) => customer.id}
        getLabel={(customer) => customer.name}
        search={search}
        onSearchChange={setSearch}
        loading={isFetching}
        placeholder="Select a customer"
        searchPlaceholder="Customer name..."
        emptyText="No customer matches."
        error={errors.customerId?.message}
        disabled={readOnly}
      />
    </FormField>
  )
}

const WarehouseField: React.FC<SectionProps> = ({ form, readOnly }) => {
  const { control, formState: { errors } } = form
  const picked = useWatch({ control, name: 'warehouseId' })
  const { data: warehouses = [] } = useGetPoWarehousesQuery()
  const selected = warehouses.find((warehouse) => String(warehouse.id) === picked)
  return (
    <FormField label="Warehouse" htmlFor="dispatch-warehouse" required error={errors.warehouseId?.message} hint={selected ? warehouseAddress(selected) : 'Where the stock leaves from'} className="sm:col-span-2">
      <Controller
        control={control}
        name="warehouseId"
        render={({ field }) => (
          <WarehouseSelect id="dispatch-warehouse" value={field.value ? Number(field.value) : null} error={errors.warehouseId?.message} disabled={readOnly} onChange={(warehouse) => field.onChange(String(warehouse.id))} />
        )}
      />
    </FormField>
  )
}

interface DispatchDetailsSectionProps extends SectionProps {
  /** Set when editing: the dispatch's saved status and customer. */
  current?: { status: DispatchStatus; customerName: string }
}

export const DispatchDetailsSection: React.FC<DispatchDetailsSectionProps> = ({ form, readOnly, current }) => {
  const { control, register, formState: { errors } } = form
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Dispatch details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label="Dispatch type" htmlFor="dispatch-type" required error={errors.type?.message}>
            <SelectShell>
              <select id="dispatch-type" disabled={readOnly} className={selectClass(errors.type?.message)} {...register('type')}>
                {DISPATCH_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </SelectShell>
          </FormField>
          <FormField label="Dispatch date" htmlFor="dispatch-date" required error={errors.dispatchDate?.message}>
            <input id="dispatch-date" type="date" disabled={readOnly} className={fieldClass(errors.dispatchDate?.message)} {...register('dispatchDate')} />
          </FormField>
          <WarehouseField form={form} readOnly={readOnly} />
          <div className="sm:col-span-2">
            <CustomerField form={form} readOnly={readOnly} savedName={current?.customerName} />
          </div>
          <FormField label="Currency" htmlFor="dispatch-currency" required error={errors.currency?.message}>
            <SelectShell>
              <select id="dispatch-currency" disabled={readOnly} className={selectClass(errors.currency?.message)} {...register('currency')}>
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </SelectShell>
          </FormField>
          <FormField label="PO reference" htmlFor="dispatch-po" error={errors.poReference?.message} hint="Typed by hand; not linked to a purchase order">
            <input id="dispatch-po" autoComplete="off" disabled={readOnly} className={fieldClass(errors.poReference?.message)} {...register('poReference')} />
          </FormField>
          {current && (
            <FormField label="Status" htmlFor="dispatch-status" error={errors.status?.message} hint="A dispatch can only move forward; once shipped it is locked" className="sm:col-span-2">
              <SelectShell>
                <select id="dispatch-status" disabled={readOnly} className={selectClass(errors.status?.message)} {...register('status')}>
                  {forwardStatuses(current.status).map((status) => (
                    <option key={status} value={status}>
                      {DISPATCH_STATUS_META[status].label}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </FormField>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Destination</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormAddressFields control={control} errors={errors} idPrefix="dispatch" disabled={readOnly} />
          <FormField label="Street address" htmlFor="dispatch-address" error={errors.address?.message} hint="Filled from the customer; change it for this dispatch if it ships elsewhere" className="sm:col-span-2">
            <input id="dispatch-address" autoComplete="off" disabled={readOnly} className={fieldClass(errors.address?.message)} {...register('address')} />
          </FormField>
        </CardContent>
      </Card>
    </div>
  )
}
