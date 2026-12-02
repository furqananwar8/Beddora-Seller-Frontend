'use client'

import React, { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Badge } from '@/design-system/badges'
import { Card, CardContent } from '@/design-system/cards'
import { NewTabLink } from '@/components/new-tab-link/NewTabLink'
import { FilterMultiSelect, type FilterOption } from '@/components/filter-bar/FilterMultiSelect'
import { FilterBar, FilterItem, FunnelIcon } from '@/components/filter-bar/FilterBar'
import { useStagedFilters } from '@/components/filter-bar/useStagedFilters'
import { FormField } from '@/components/form-field/FormField'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useAppAbility } from '@/hooks/useAppAbility'
import { usePageSize } from '@/hooks/usePageSize'
import { sessionCode, sourceHref } from '@/features/barcode/session/scanSession'
import { useGetScanFlagsQuery, useReopenScanFlagMutation, type ScanFlagStatus, type ScanFlagType } from '@/services/api/scanFlags.api'
import { cn } from '@/utils/cn'
import { FlagDrawer } from './FlagDrawer'
import { FlagFilesModal } from './FlagFilesModal'
import { FlagSubjectCell } from './FlagSubjectCell'
import { FLAG_TYPES, FLAG_TYPE_BADGE, FLAG_TYPE_LABEL, flagCode, flagWhen } from './flagMeta'

const PAGE_SIZE = 10

type Filters = {
  search: string
  statuses: ScanFlagStatus[]
  types: ScanFlagType[]
}
/** Every flag by default (resolved ones are kept for later); the server lists open flags first. */
const DEFAULT_FILTERS: Filters = { search: '', statuses: [], types: [] }

const STATUS_OPTIONS: FilterOption[] = [
  { value: 'OPEN', label: 'Open' },
  { value: 'RESOLVED', label: 'Resolved' },
]
const TYPE_OPTIONS: FilterOption[] = FLAG_TYPES.map((value) => ({ value, label: FLAG_TYPE_LABEL[value] }))

/** Barcode › Scanning Sessions › Scan flags: what was flagged while scanning, open first. A notification link opens its flag directly. */
export const ScanFlagsTab: React.FC = () => {
  const params = useSearchParams()
  const canResolve = useAppAbility().can('write', 'barcode:scan-flags.resolve')
  const { success, failure } = useApiFeedback()
  const [reopen] = useReopenScanFlagMutation()
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(PAGE_SIZE)
  // A link from a session (View flags) arrives with the record or SKU to look for, across open and resolved
  const [initialFilters] = useState<Filters>(() => {
    const search = params.get('search') ?? ''
    return { ...DEFAULT_FILTERS, search }
  })
  const filters = useStagedFilters(DEFAULT_FILTERS, () => setPage(1), initialFilters)
  const { draft, setDraft, applied, changed } = filters
  const initial = Number(params.get('flag'))
  const [filesId, setFilesId] = useState<number | null>(null)
  const [openId, setOpenId] = useState<number | null>(Number.isInteger(initial) && initial > 0 ? initial : null)

  const { data, isLoading, isFetching, isError } = useGetScanFlagsQuery(
    { page, limit: pageSize, search: applied.search.trim(), ...(applied.statuses.length ? { statuses: applied.statuses } : {}), ...(applied.types.length ? { types: applied.types } : {}) }
  )

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-primary">Filters</h2>
          <p className="text-xs text-text-muted">Type a search or pick filters, then filter</p>
        </div>
        <FilterBar pendingCount={changed.size} activeCount={filters.activeCount} onApply={filters.apply} onReset={filters.reset} applyLabel="Filter" applyIcon={<FunnelIcon />}>
          <FilterItem wide>
            <FormField label="Search" htmlFor="flag-search">
              <input
                id="flag-search"
                type="search"
                value={draft.search}
                onChange={(event) => setDraft('search', event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && filters.apply()}
                placeholder="Record, SKU, scanned code or note…"
                className={cn('ds-input ds-input-default rounded-lg', changed.has('search') && 'border-primary-500 ring-1 ring-primary-500')}
              />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Status" htmlFor="flag-status">
              <FilterMultiSelect id="flag-status" options={STATUS_OPTIONS} value={draft.statuses} onChange={(value) => setDraft('statuses', value as ScanFlagStatus[])} anyLabel="Any status" highlighted={changed.has('statuses')} />
            </FormField>
          </FilterItem>
          <FilterItem>
            <FormField label="Issue type" htmlFor="flag-type">
              <FilterMultiSelect id="flag-type" options={TYPE_OPTIONS} value={draft.types} onChange={(value) => setDraft('types', value as ScanFlagType[])} anyLabel="Any type" highlighted={changed.has('types')} />
            </FormField>
          </FilterItem>
        </FilterBar>
      </div>

      <Card className={cn(isFetching && 'opacity-70 transition-opacity')}>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary-100 text-xs text-secondary-600">
                <tr>
                  {['Flag', 'Record', 'Session', 'SKU / code', 'Issue', 'Flagged by', 'Raised', 'Files', 'Reminders', 'Status', 'Actions'].map((label) => (
                    <th key={label} className="px-3.5 py-3 text-center align-middle font-semibold">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-text-muted">
                      Loading flags…
                    </td>
                  </tr>
                )}
                {isError && (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-danger-600">
                      Could not load the flags.
                    </td>
                  </tr>
                )}
                {data && data.data.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-text-muted">
                      {filters.appliedCount > 0 ? 'No flags match these filters.' : 'Nothing is flagged. Problems found while scanning appear here.'}
                    </td>
                  </tr>
                )}
                {data?.data.map((flag) => (
                  <tr key={flag.id} className="border-t border-border hover:bg-secondary-50">
                    <td className="px-3.5 py-3 text-center align-middle font-mono text-xs font-bold">{flagCode(flag.id)}</td>
                    <td className="px-3.5 py-3 text-center align-middle font-mono text-xs">
                      <NewTabLink href={sourceHref(flag)} title="Open the flagged record in a new tab">
                        {flag.sourceRef}
                      </NewTabLink>
                    </td>
                    <td className="px-3.5 py-3 text-center align-middle font-mono text-xs">
                      {flag.sessionId ? (
                        <NewTabLink href={`/dashboard/barcode/session/${flag.sessionId}`} title="Open the scan session in a new tab">
                          {sessionCode(flag.sessionId)}
                        </NewTabLink>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-center align-middle font-mono text-xs">
                      <FlagSubjectCell flag={flag} />
                    </td>
                    <td className="px-3.5 py-3 text-center align-middle">
                      <Badge variant={FLAG_TYPE_BADGE[flag.type]} size="sm">
                        {FLAG_TYPE_LABEL[flag.type]}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-3 text-center align-middle">{flag.flaggedBy.name ?? '-'}</td>
                    <td className="px-3.5 py-3 text-center align-middle text-xs">{flagWhen(flag.createdAt)}</td>
                    <td className="px-3.5 py-3 text-center align-middle">{flag.fileCount ? (
                        <button type="button" onClick={() => setFilesId(flag.id)} title="View the files" className="font-semibold text-primary-600 hover:underline">
                          📎 {flag.fileCount}
                        </button>
                      ) : (
                        '-'
                      )}</td>
                    <td className="px-3.5 py-3 text-center align-middle">{flag.reminderCount}</td>
                    <td className="px-3.5 py-3 text-center align-middle">
                      <Badge variant={flag.status === 'OPEN' ? 'warning' : 'success'} size="sm">
                        {flag.status === 'OPEN' ? 'Open' : 'Resolved'}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-3 text-center align-middle">
                      <RowActionsMenu
                        label={flagCode(flag.id)}
                        items={[
                          { key: 'view', label: 'View flag', onSelect: () => setOpenId(flag.id) },
                          ...(canResolve && flag.status === 'OPEN' ? [{ key: 'resolve', label: 'Mark resolved', onSelect: () => setOpenId(flag.id) }] : []),
                          ...(canResolve && flag.status === 'RESOLVED'
                            ? [{ key: 'reopen', label: 'Reopen', onSelect: () => void reopen(flag.id).unwrap().then(() => success(`${flagCode(flag.id)} reopened`)).catch((error) => failure(error, 'Could not reopen the flag')) }]
                            : []),
                          ...(flag.sessionId ? [{ key: 'session', label: 'Open session', onSelect: () => window.open(`/dashboard/barcode/session/${flag.sessionId}`, '_blank', 'noopener') }] : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.totalRecords > 0 && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={setPage} itemLabel="flags" />}
        </CardContent>
      </Card>

      <FlagFilesModal flagId={filesId} onClose={() => setFilesId(null)} />
      <FlagDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
