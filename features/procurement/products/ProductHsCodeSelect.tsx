'use client'

import React, { useState } from 'react'
import { HsCodeSelect } from '@/features/shipping/shared/HsCodeSelect'
import { useDebounce } from '@/hooks/useDebounce'
import { useGetProductHsCodesQuery } from '@/services/api/procurement.api'

interface ProductHsCodeSelectProps {
  id: string
  value: string
  onChange: (code: string) => void
  error?: string
  disabled?: boolean
  ariaLabel?: string
}

/** The HS code of a product or variation: optional, searched in the US and Canadian tariffs (the server returns the best matches). */
export function ProductHsCodeSelect(props: ProductHsCodeSelectProps) {
  const [search, setSearch] = useState('')
  const debounced = useDebounce(search, 250)
  const { data, isFetching } = useGetProductHsCodesQuery({ search: debounced })
  return <HsCodeSelect {...props} catalogue={data ?? []} catalogueLoading={isFetching && !data} allowNone unknownLabel="Current code" onSearchChange={setSearch} />
}
