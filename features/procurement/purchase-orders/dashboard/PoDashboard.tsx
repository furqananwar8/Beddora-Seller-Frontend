'use client'

import React, { useMemo, useState } from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { FormField } from '@/components/form-field/FormField'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { Container } from '@/components/layout'
import { useGetPurchaseOrderFilterOptionsQuery, type PoDestination } from '@/services/api/procurement.api'
import { DESTINATION_OPTIONS } from '../../shared/poMeta'
import { PoTabs } from '../PoTabs'
import { ApprovalsByDateChart, PaymentsByMonthChart } from './PoDashboardCharts'
import { PoDashboardKpis } from './PoDashboardKpis'
import { ActionLists, ApprovalSpeedCard, DestinationsCard, EtdCard, PackingCard, PipelineCard, SuppliersCard, UnpaidCard } from './PoDashboardPanels'
import { usePoDashboardStream } from './usePoDashboardStream'

const day = (date: Date) => date.toISOString().slice(0, 10)
const yearStart = () => `${new Date().getFullYear()}-01-01`

export const PoDashboard: React.FC = () => {
  const [period, setPeriod] = useState<DateRangeValue>({ startDate: yearStart(), endDate: day(new Date()) })
  const [destinations, setDestinations] = useState<PoDestination[]>([])
  const [supplierIds, setSupplierIds] = useState<number[]>([])
  const { data: options, isLoading: loadingOptions } = useGetPurchaseOrderFilterOptionsQuery()
  const supplierOptions: FilterOption<number>[] = (options?.suppliers ?? []).map(({ id, name }) => ({ value: id, label: name }))

  const params = useMemo(
    () => ({ from: period.startDate ?? yearStart(), to: period.endDate ?? day(new Date()), destinations, supplierIds }),
    [period, destinations, supplierIds]
  )
  const { data, error, reload } = usePoDashboardStream(params)

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Purchase orders</h1>
        <p className="text-sm text-text-muted">Approvals, payments and packing at a glance. It updates by itself when a PO changes.</p>
      </div>
      <PoTabs />

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm sm:grid-cols-3 sm:p-4">
        <FormField label="Approved between">
          <div className="rounded-lg [&>div]:block [&>div]:w-full [&>div>button]:h-10 [&>div>button]:w-full [&>div>button]:py-0 [&>div>button>span]:flex-1 [&>div>button>span]:text-left">
            <DateRangePicker value={period} onChange={setPeriod} showPresets={false} placeholder="This year" />
          </div>
        </FormField>
        <FormField label="Destination" htmlFor="dash-destination">
          <FilterMultiSelect id="dash-destination" options={DESTINATION_OPTIONS} value={destinations} onChange={setDestinations} anyLabel="Any destination" />
        </FormField>
        <FormField label="Supplier" htmlFor="dash-supplier">
          <FilterMultiSelect id="dash-supplier" options={supplierOptions} value={supplierIds} onChange={setSupplierIds} anyLabel="Any supplier" loading={loadingOptions} />
        </FormField>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-lg border border-danger-300 bg-danger-50 px-3 py-2 text-sm text-danger-700">
          <span>{error}</span>
          <button type="button" className="font-semibold underline" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      <div className="space-y-4">
        <PoDashboardKpis data={data} />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ApprovalsByDateChart data={data} />
          <PaymentsByMonthChart data={data} />
        </div>
        <PipelineCard data={data} />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <UnpaidCard data={data} />
          <PackingCard data={data} />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <EtdCard data={data} />
          <DestinationsCard data={data} />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <SuppliersCard data={data} />
          </div>
          <ApprovalSpeedCard data={data} />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <ActionLists data={data} />
        </div>
      </div>
    </Container>
  )
}
