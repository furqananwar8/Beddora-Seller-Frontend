'use client'

import React, { useState } from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { FilterBar, FilterItem } from '@/components/filter-bar/FilterBar'
import { FilterMultiSelect } from '@/components/filter-bar/FilterMultiSelect'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Button } from '@/design-system/buttons'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableStatusRow } from '@/design-system/tables'
import { usePageSize } from '@/hooks/usePageSize'
import { useReportExport } from '@/hooks/useReportExport'
import { useGetHandoverCreatorsQuery, useGetHandoverGroupsQuery, type HandoverGroup } from '@/services/api/scanHandover.api'
import { ANY_DATE, LIST_DATE_PRESETS } from '@/utils/dateRangeFilter'
import { cn } from '@/utils/cn'
import { LineCells, OrderLink, orderKey } from './OrderLinks'

type SignedFilter = 'any' | 'signed' | 'unsigned'
interface Filters extends Record<string, unknown> {
  search: string
  createdBy: number[]
  created: DateRangeValue
  signed: SignedFilter
}
const DEFAULT_FILTERS: Filters = { search: '', createdBy: [], created: ANY_DATE, signed: 'any' }
const INPUT = 'ds-input ds-input-default rounded-lg'
const SIGNED_OPTIONS: Array<{ value: SignedFilter; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'signed', label: 'Signed' },
  { value: 'unsigned', label: 'Not signed' },
]

/** The groups made so far, newest first; a group opens to its orders and their trackings. */
export const HandoverGroupsTab: React.FC = () => {
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(10)
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1))
  const { applied, draft, setDraft, changed } = filters
  const [open, setOpen] = useState<number | null>(null)
  const { start, isExporting } = useReportExport('scan-handover', { noun: 'handover PDF' })

  const { data: creators = [], isLoading: loadingCreators } = useGetHandoverCreatorsQuery()
  const { data, isLoading, isFetching, isError } = useGetHandoverGroupsQuery({
    page,
    limit: pageSize,
    search: applied.search.trim() || undefined,
    createdBy: applied.createdBy.length ? applied.createdBy.join(',') : undefined,
    from: applied.created.startDate || undefined,
    to: applied.created.endDate || undefined,
    signed: applied.signed === 'any' ? undefined : applied.signed,
  })
  const rows = data?.data ?? []

  return (
    <>
      <div className="mb-4 rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Pick any combination, then apply</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="hg-search">
              <input id="hg-search" type="search" value={draft.search} onChange={(e) => setDraft('search', e.target.value)} placeholder="Group, order # or tracking #" className={INPUT} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Created by" htmlFor="hg-creator">
              <FilterMultiSelect id="hg-creator" options={creators.map((user) => ({ value: user.id, label: user.name }))} value={draft.createdBy} onChange={(v) => setDraft('createdBy', v)} anyLabel="Anyone" highlighted={changed.has('createdBy')} loading={loadingCreators} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Created">
              <div className={cn('rounded-lg [&>div]:block [&>div]:w-full [&>div>button]:h-10 [&>div>button]:w-full [&>div>button]:py-0 [&>div>button>span]:flex-1 [&>div>button>span]:text-left', changed.has('created') && 'ring-1 ring-primary-500')}>
                <DateRangePicker value={draft.created} onChange={(range) => setDraft('created', range)} presets={LIST_DATE_PRESETS} placeholder="All time" />
              </div>
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Signature" htmlFor="hg-signed">
              <select id="hg-signed" value={draft.signed} onChange={(e) => setDraft('signed', e.target.value as SignedFilter)} className={cn(INPUT, changed.has('signed') && 'ring-1 ring-primary-500')}>
                {SIGNED_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
        <Table wrapperClassName="overflow-visible">
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Group</TableHead>
              <TableHead className="text-center">Orders</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Created by</TableHead>
              <TableHead>Signature</TableHead>
              <TableHead>PDF</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading || isError || rows.length === 0 ? (
              <TableStatusRow colSpan={7} loading={isLoading} tone={isError ? 'danger' : 'muted'}>
                {isError ? 'Could not load the handovers' : 'No handovers yet'}
              </TableStatusRow>
            ) : (
              rows.map((group) => <GroupRows key={group.id} group={group} open={open === group.id} dim={isFetching} exporting={isExporting} onToggle={() => setOpen(open === group.id ? null : group.id)} onPdf={() => start('pdf', { handoverId: group.id })} />)
            )}
          </TableBody>
        </Table>
        <PaginationFooter page={page} pageSize={pageSize} totalItems={data?.totalRecords ?? 0} totalPages={data?.totalPages ?? 1} onPageChange={setPage} selectablePageSize itemLabel="groups" />
      </div>
    </>
  )
}

interface GroupRowsProps {
  group: HandoverGroup
  open: boolean
  dim: boolean
  exporting: boolean
  onToggle: () => void
  onPdf: () => void
}

/** A group row and, when open, its orders in a small table of their own (it has its own column titles). */
const GroupRows: React.FC<GroupRowsProps> = ({ group, open, dim, exporting, onToggle, onPdf }) => (
  <>
    <TableRow className={cn('font-medium', open && 'bg-secondary-50', dim && 'opacity-60')}>
      <TableCell className="align-middle">
        <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} orders of ${group.reference}`} onClick={onToggle} className="text-text-muted">
          {open ? '▾' : '▸'}
        </button>
      </TableCell>
      <TableCell className="text-center align-middle font-mono text-xs">{group.reference}</TableCell>
      <TableCell className="text-center align-middle">{group.orders.length}</TableCell>
      <TableCell className="whitespace-nowrap text-center align-middle text-xs">{new Date(group.createdAt).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}</TableCell>
      <TableCell className="text-center align-middle">{group.createdBy.name}</TableCell>
      <TableCell className="text-center align-middle">{group.signed ? 'Signed' : 'Not signed'}</TableCell>
      <TableCell className="text-center align-middle">
        <Button type="button" variant="ghost" size="sm" disabled={exporting} onClick={onPdf}>
          Download PDF
        </Button>
      </TableCell>
    </TableRow>
    {open && (
      <TableRow className="bg-secondary-50/60">
        <TableCell colSpan={7} className="text-center">
          <div className="inline-block overflow-hidden rounded-md border border-border bg-surface text-left">
            <table className="w-[40rem] table-fixed text-sm">
              <thead className="bg-secondary-50 text-xs text-text-muted">
                <tr>
                  <th className="w-8 px-3 py-2 text-center font-medium">#</th>
                  <th className="w-36 px-3 py-2 text-center font-medium">Order</th>
                  <th className="px-3 py-2 text-center font-medium">SKU</th>
                  <th className="w-14 px-3 py-2 text-center font-medium">Qty</th>
                  <th className="w-44 px-3 py-2 text-center font-medium">Tracking</th>
                </tr>
              </thead>
              <tbody>
                {group.orders.map((order, index) => (
                  <tr key={orderKey(order)} className="border-t border-border">
                    <td className="px-3 py-2 text-center align-middle text-text-muted">{index + 1}</td>
                    <td className="px-3 py-2 text-center align-middle">
                      <OrderLink orderId={order.orderId} />
                    </td>
                    <LineCells lines={order.lines} plain />
                    <td className="px-3 py-2 text-center align-middle font-mono text-xs">{order.trackingNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCell>
      </TableRow>
    )}
  </>
)
