'use client'

import React from 'react'
import { Combobox } from '@/components/combobox/Combobox'
import type { SupplierRef } from '@/services/api/procurement.api'
import { useSupplierOptions } from './SupplierSelect'

interface BaseProps {
  value: string
  placeholder: string
  error?: string
  disabled?: boolean
  maxLength?: number
  className?: string
}

/** Supplier typed by hand or picked from our partners (a pick also hands back its contact). */
export const SupplierNameCombobox: React.FC<BaseProps & { onChange: (name: string, supplier?: SupplierRef) => void }> = ({ onChange, ...rest }) => {
  const lookup = useSupplierOptions()
  return (
    <Combobox<SupplierRef>
      {...rest}
      options={lookup.options}
      getKey={(supplier) => supplier.id}
      getLabel={(supplier) => supplier.name}
      renderOption={(supplier) => (
        <span className="flex items-center justify-between gap-2">
          <span className="truncate">{supplier.name}</span>
          {supplier.contactName && <span className="shrink-0 text-xs text-text-muted">{supplier.contactName}</span>}
        </span>
      )}
      onPick={(supplier) => onChange(supplier.name, supplier)}
      onCommit={(text) => onChange(text)}
      onInputChange={lookup.setSearch}
      onOpenChange={lookup.setOpen}
      loading={lookup.isFetching}
      emptyText="No supplier by that name; the typed name is kept."
    />
  )
}

/** Point of contact typed by hand or picked from the contacts of our suppliers. */
export const ContactCombobox: React.FC<BaseProps & { onChange: (contact: string) => void }> = ({ onChange, ...rest }) => {
  const lookup = useSupplierOptions()
  const withContact = lookup.options.filter((supplier) => supplier.contactName)
  return (
    <Combobox<SupplierRef>
      {...rest}
      options={withContact}
      getKey={(supplier) => supplier.id}
      getLabel={(supplier) => supplier.contactName ?? ''}
      renderOption={(supplier) => (
        <span className="flex items-center justify-between gap-2">
          <span className="truncate">{supplier.contactName}</span>
          <span className="shrink-0 text-xs text-text-muted">{supplier.name}</span>
        </span>
      )}
      onPick={(supplier) => onChange(supplier.contactName ?? '')}
      onCommit={onChange}
      onInputChange={lookup.setSearch}
      onOpenChange={lookup.setOpen}
      loading={lookup.isFetching}
      emptyText="No saved contact; the typed name is kept."
    />
  )
}
