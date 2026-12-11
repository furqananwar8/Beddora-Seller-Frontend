'use client'

import React, { useMemo } from 'react'
import DateRangePicker from '@/components/date-range-picker/DateRangePicker'
import { FILL_PICKER, FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { Container } from '@/components/layout'
import { useGetGeneralLedgerQuery } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'
import { toProperName } from '@/utils/format'
import { PartnerSelect } from '../payment-requests/PartnerSelect'
import { defaultLedgerFilters, ledgerParams } from './ledgerFilters'
import { LedgerTable } from './LedgerTable'

/** A supplier's account: purchases owed (credit) against payments made (debit), with the running balance, per currency. */
export const GeneralLedgerScreen: React.FC = () => {
  const defaults = useMemo(defaultLedgerFilters, [])
  const filters = useStagedFilters(defaults)
  const { draft, setDraft, applied, changed } = filters
  const params = ledgerParams(applied)
  const { data, isLoading, isFetching, isError } = useGetGeneralLedgerQuery(params ?? { partnerId: 0 }, { skip: !params })

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 px-1 sm:mb-6">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">General Ledger</h1>
        <p className="mt-1 text-sm text-text-muted">Purchases and payments of a supplier, with the balance after each entry. Cr is owed to the supplier.</p>
      </div>
      <div className="mb-4 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Supplier / Vendor" htmlFor="ledger-partner">
              <PartnerSelect id="ledger-partner" selected={draft.partner} onSelect={(partner) => setDraft('partner', partner)} />
            </FormField>
          </FilterItem>
          <FilterItem wide>
            <FormField label="Date">
              <div className={cn(FILL_PICKER, changed.has('range') && 'ring-1 ring-primary-500')}>
                <DateRangePicker value={draft.range} onChange={(next) => setDraft('range', next)} placeholder="All dates" />
              </div>
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className={cn('space-y-4', isFetching && !isLoading && 'opacity-70 transition-opacity')}>
        {!params ? (
          <p className="py-10 text-center text-sm text-text-muted">Pick a supplier to see their ledger.</p>
        ) : isLoading ? (
          <p className="py-10 text-center text-sm text-text-muted">Loading…</p>
        ) : isError || !data ? (
          <p className="py-10 text-center text-sm text-danger-600">Could not load the ledger.</p>
        ) : data.ledgers.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted">{toProperName(data.partner.name)} has no purchases or payments in this period.</p>
        ) : (
          data.ledgers.map((ledger) => <LedgerTable key={ledger.currency} ledger={ledger} from={params.from} />)
        )}
      </div>
    </Container>
  )
}
