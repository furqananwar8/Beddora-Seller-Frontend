'use client'

import React from 'react'
import { useCitySearch } from '@/components/address-fields/AddressFields'
import { FormField } from '@/components/form-field/FormField'
import { SearchableSelect } from '@/components/searchable-select/SearchableSelect'
import { useGetCountriesQuery, type GeoCity, type GeoCountry } from '@/services/api/geo.api'
import { useGetLoadingPortsQuery } from '@/services/api/procurement.api'

export interface LoadingPlace {
  country: string
  city: GeoCity | null
  port: string | null
}

export const EMPTY_PLACE: LoadingPlace = { country: '', city: null, port: null }

interface LoadingPlaceFieldsProps {
  value: LoadingPlace
  onChange: (value: LoadingPlace) => void
  disabled?: boolean
  errors?: Partial<Record<keyof LoadingPlace, string>>
}

/** Where the goods load from: country first, then a city and a port of that country (changing the country clears both), as on the container form. */
export const LoadingPlaceFields: React.FC<LoadingPlaceFieldsProps> = ({ value, onChange, disabled, errors = {} }) => {
  const { data: countries = [], isLoading: loadingCountries } = useGetCountriesQuery()
  const cities = useCitySearch(value.country)
  const { data: ports = [], isFetching: loadingPorts } = useGetLoadingPortsQuery(value.country, { skip: !value.country })
  const country = countries.find((item) => item.code === value.country) ?? null

  return (
    <>
      <FormField label="Country" htmlFor="pl-loading-country" error={errors.country}>
        <SearchableSelect<GeoCountry>
          id="pl-loading-country"
          value={country}
          onChange={(next) => next.code !== value.country && onChange({ country: next.code, city: null, port: null })}
          options={countries}
          getKey={(item) => item.code}
          getLabel={(item) => item.name}
          loading={loadingCountries}
          placeholder="Select country"
          searchPlaceholder="Search countries..."
          error={errors.country}
          disabled={disabled}
        />
      </FormField>
      <FormField label="City" htmlFor="pl-loading-city" error={errors.city}>
        <SearchableSelect<GeoCity>
          id="pl-loading-city"
          value={value.city}
          onChange={(city) => onChange({ ...value, city })}
          options={cities.cities}
          getKey={(city) => `${city.provinceCode}:${city.name}`}
          getLabel={(city) => (city.provinceCode ? `${city.name}, ${city.provinceCode}` : city.name)}
          search={cities.search}
          onSearchChange={cities.setSearch}
          onOpenChange={cities.setOpen}
          loading={cities.isFetching}
          placeholder="Select city"
          searchPlaceholder="Search cities..."
          emptyText="No city by that name here."
          error={errors.city}
          disabled={disabled || !value.country}
        />
      </FormField>
      <FormField label="Port of loading" htmlFor="pl-loading-port" error={errors.port}>
        <SearchableSelect<string>
          id="pl-loading-port"
          value={value.port}
          onChange={(port) => onChange({ ...value, port })}
          options={ports}
          getKey={(port) => port}
          getLabel={(port) => port}
          loading={loadingPorts}
          placeholder="Select port"
          searchPlaceholder="Search ports..."
          emptyText="No ports listed for this country."
          error={errors.port}
          disabled={disabled || !value.country}
        />
      </FormField>
    </>
  )
}
