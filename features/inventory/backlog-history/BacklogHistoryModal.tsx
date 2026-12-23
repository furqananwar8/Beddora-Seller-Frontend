'use client'

import React, { useState } from 'react'
import { HistoryToolbar, type HistoryFilters } from '@/components/history-toolbar/HistoryToolbar'
import { MultiSelectInput } from '@/components/multi-select-input/MultiSelectInput'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { usePageSize } from '@/hooks/usePageSize'
import { useGetBacklogHistoryQuery, useGetBacklogFiltersQuery } from '@/services/api/backlogHistory.api'
import { cn } from '@/utils/cn'
import { ANY_DATE } from '@/utils/dateRangeFilter'

const PAGE_SIZE_SCOPE = 'backlog-history'

interface BacklogFilters extends HistoryFilters {
  skus: string[]
  channels: string[]
}

const NO_FILTERS: BacklogFilters = { search: '', dateRange: ANY_DATE, skus: [], channels: [] }

const HEADINGS = ['Date', 'SKU', 'Units', 'Screen', 'Record', 'Direction', 'Session', 'Linked', 'By']

// The sheet's times are kept as typed, so they are read back in UTC rather than moved to the browser's zone
const WHEN = (iso: string) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })

const count = (value: number) => value.toLocaleString('en-CA')

/** The old warehouse sheet's outbound and return history, newest first, for any choice of SKUs and channels. */
export const BacklogHistoryModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const pageSize = usePageSize(10, PAGE_SIZE_SCOPE)
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState(NO_FILTERS)
  const [applied, setApplied] = useState(NO_FILTERS)
  const { data: filterOptions } = useGetBacklogFiltersQuery(undefined, { skip: !isOpen })
  const { data: result, isLoading, isFetching, isError } = useGetBacklogHistoryQuery(
    { skus: applied.skus, channels: applied.channels, search: applied.search.trim(), from: applied.dateRange.startDate || undefined, to: applied.dateRange.endDate || undefined, page, limit: pageSize },
    { skip: !isOpen }
  )
  const data = result?.data ?? []
  const filtered = applied.skus.length > 0 || applied.channels.length > 0 || applied.search.trim() !== '' || Boolean(applied.dateRange.startDate)
  const apply = (next: BacklogFilters) => {
    setPending(next)
    setApplied(next)
    setPage(1)
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Backlog history" size="2xl" className="max-w-[90rem]" bodyClassName="flex flex-col">
      <p className="mb-3 text-sm text-text-muted">
        {result ? `${count(result.totals.OUT)} units out · ${count(result.totals.IN)} units returned. ` : ''}Entries from the old warehouse sheet, newest first.
      </p>
      <HistoryToolbar pending={pending} applied={applied} searchPlaceholder="Search SKU, UPC, channel or tracking" onChange={setPending} onApply={() => apply(pending)} onReset={() => apply(NO_FILTERS)}>
        {(
          [
            ['skus', 'SKU', 'w-72'],
            ['channels', 'Channel', 'w-60'],
          ] as const
        ).map(([key, title, width]) => (
          <MultiSelectInput
            key={key}
            title={title}
            options={(filterOptions?.[key] ?? []).map((value) => ({ id: value, name: value }))}
            value={pending[key]}
            onChange={(next) => setPending({ ...pending, [key]: next })}
            placeholder={`All ${title}s`}
            allLabel={`All ${title}s`}
            className={width}
            panelClassName="max-h-72 overflow-y-auto"
          />
        ))}
      </HistoryToolbar>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-danger-600">Could not load the entries.</p>
      ) : data.length === 0 ? (
        <p className="min-h-[18rem] py-6 text-center text-text-muted">{filtered ? 'No entries match this filter.' : 'No backlog history has been loaded.'}</p>
      ) : (
        <div className={cn('flex min-h-0 flex-col', isFetching && 'opacity-70 transition-opacity')}>
          <div className="min-h-[18rem] overflow-auto rounded-lg border border-border">
            <Table className="min-w-full" wrapperClassName="overflow-visible">
              <TableHeader className="sticky top-0 z-10 bg-secondary-50 shadow-sm text-xs uppercase tracking-wide text-text-muted">
                <TableRow>
                  {HEADINGS.map((heading) => (
                    <TableHead key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((entry) => (
                  <TableRow key={entry.id} className="border-t border-border text-center">
                    <TableCell className="whitespace-nowrap px-3 py-2">{WHEN(entry.at)}</TableCell>
                    <TableCell className="px-3 py-2 font-semibold">{entry.sku ?? `UPC ${entry.upc}`}</TableCell>
                    <TableCell className={cn('px-3 py-2 font-semibold tabular-nums', entry.direction === 'OUT' && 'text-warning-700')}>
                      {entry.direction === 'OUT' ? '−' : '+'}
                      {count(entry.units)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.channel}</TableCell>
                    <TableCell className="min-w-[14rem] max-w-none whitespace-normal break-all px-3 py-2 font-mono text-xs">
                      {entry.trackingNo ?? '—'}
                      {entry.courier && <span className="block font-sans text-text-muted">{entry.courier}</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.direction === 'IN' ? 'Inventory In' : 'Inventory Out'}</TableCell>
                    {/* The sheet kept no scan session, linked record or user */}
                    <TableCell className="px-3 py-2">—</TableCell>
                    <TableCell className="px-3 py-2">—</TableCell>
                    <TableCell className="px-3 py-2">—</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {result && (
                <TableFooter className="sticky bottom-0 z-10 border-t border-border bg-secondary-50 text-center font-semibold">
                  <TableRow>
                    <TableCell className="px-3 py-2 text-left" colSpan={2}>
                      Total · {count(result.totalRecords)} {result.totalRecords === 1 ? 'entry' : 'entries'}
                    </TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{count(result.totals.IN - result.totals.OUT)}</TableCell>
                    <TableCell className="px-3 py-2" colSpan={6} />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </div>
          {result && <PaginationFooter selectablePageSize pageSizeScope={PAGE_SIZE_SCOPE} page={result.page} pageSize={result.limit} totalItems={result.totalRecords} totalPages={result.totalPages} onPageChange={setPage} itemLabel="entries" />}
        </div>
      )}
    </Modal>
  )
}
