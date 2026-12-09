'use client'

import React, { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Container } from '@/components/layout'
import { PaginationFooter } from '@/components/pagination-footer/PaginationFooter'
import { TreeTable, type TreeColumn } from '@/components/tree-table/TreeTable'
import { Button } from '@/design-system/buttons'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import { useAppAbility } from '@/hooks/useAppAbility'
import { PAGED_TABLE_RESERVE, useFitToViewport } from '@/hooks/useFitToViewport'
import { useReportExport } from '@/hooks/useReportExport'
import { useGetContainerCostsQuery, type ContainerCostItem } from '@/services/api/procurement.api'
import { cn } from '@/utils/cn'
import { ContainerStatusBadge, DESTINATION_ROW_TINT } from '../../shared/poMeta'
import { ContainerCell, skuSummary } from '../list/ContainerCell'
import { ContainerFilterBar } from '../list/ContainerFilterBar'
import { useContainerListState } from '../list/useContainerListState'
import { ContainerCostDetail } from './ContainerCostDetail'
import { mergeOriginals, OriginalAmount } from './OriginalAmount'
import { CostMappingModal } from './CostMappingModal'

const money = (container: ContainerCostItem, value: number, original?: Record<string, number>) => (
  <div className="whitespace-nowrap tabular-nums">
    {formatCurrencyAmount(container.currency, value)}
    <OriginalAmount amounts={original} />
  </div>
)
/** What the container's expenses were before conversion: the invoices' additional expense and every expense column. */
const expensesOriginal = (container: ContainerCostItem) => mergeOriginals(container.totals.additionalOriginal, ...Object.values(container.totals.costsOriginal ?? {}))
const expensesOf = (container: ContainerCostItem) => container.totals.additionalExpense + Object.values(container.totals.costs).reduce((sum, value) => sum + value, 0)

const COLUMNS: TreeColumn<ContainerCostItem>[] = [
  {
    key: 'container',
    header: 'Container',
    className: 'min-w-[150px] text-left',
    render: (container) => <ContainerCell container={container} detail={skuSummary(container.skuCount, container.totals.units)} />,
  },
  { key: 'cbm', header: 'CBM', render: (container) => <span className="font-mono text-xs">{container.totals.cbm.toFixed(2)}</span> },
  { key: 'goods', header: 'Goods (FOB)', render: (container) => money(container, container.totals.goods, container.totals.goodsOriginal) },
  { key: 'expenses', header: 'Expenses', render: (container) => money(container, expensesOf(container), expensesOriginal(container)) },
  { key: 'total', header: 'Landed total', render: (container) => <span className="font-semibold">{money(container, container.totals.total)}</span> },
  { key: 'status', header: 'Status', render: (container) => <ContainerStatusBadge status={container.status} /> },
]

/** Every container with its landed cost; opening one shows the cost per SKU, per PO. */
export const CostAnalysisScreen: React.FC = () => {
  // "Full cost analysis" on a container links here with `?container=CID#…`: the list starts on that container and its row is open
  const target = useSearchParams().get('container')
  const list = useContainerListState(target ?? '')
  const fit = useFitToViewport<HTMLDivElement>(PAGED_TABLE_RESERVE)
  const { data, isLoading, isFetching, isError } = useGetContainerCostsQuery(list.params)
  const canMap = useAppAbility().can('write', 'containers:cost-analysis.mapping')
  const [mapping, setMapping] = useState(false)
  // Built by the export worker; the file downloads by itself when the server announces it over SSE
  const { start: startExport, isExporting } = useReportExport('container-cost-analysis')
  const { page: _page, limit: _limit, ...exportFilters } = list.params

  return (
    <Container size="full" className="py-4 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary sm:text-2xl">Cost Analysis</h1>
          <p className="text-sm text-text-muted">Landed cost per SKU: invoice price and expenses, plus freight and trucking by CBM, duties and brokerage by value</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={!data?.totalRecords || isExporting} onClick={() => void startExport('xlsx', exportFilters)}>
            {isExporting ? 'Exporting…' : 'Export Excel'}
          </Button>
          {canMap && (
            <Button type="button" size="sm" variant="outline" onClick={() => setMapping(true)}>
              Map expense columns
            </Button>
          )}
        </div>
      </div>

      <ContainerFilterBar state={list} idPrefix="ca" />

      <div className={cn('overflow-hidden rounded-lg border border-border bg-surface shadow-sm', isFetching && 'opacity-70 transition-opacity')}>
        {/* The box is the one scroller, fitted to the window, so the sideways scrollbar is in view without scrolling the page down to it */}
        <div ref={fit.ref} style={fit.style} className="relative max-h-[calc(100vh-380px)] overflow-auto">
          <TreeTable<ContainerCostItem>
            wrapperClassName="overflow-visible"
            columns={COLUMNS}
            rows={data?.data ?? []}
            getKey={(container) => container.id}
            getChildren={() => []}
            autoExpand={target ? (container) => container.containerNo === target : undefined}
            getRowClassName={(container) => DESTINATION_ROW_TINT[container.destination]}
            renderDetail={(container) => <ContainerCostDetail containerId={container.id} />}
            expandLabel="cost analysis"
            isLoading={isLoading}
            isError={isError}
            emptyText={list.filtered ? 'No container matches.' : 'No containers yet.'}
            errorText="Could not load the cost analysis."
          />
        </div>
        {data && <PaginationFooter selectablePageSize page={data.page} pageSize={data.limit} totalItems={data.totalRecords} totalPages={data.totalPages} onPageChange={list.setPage} itemLabel="containers" />}
      </div>

      <CostMappingModal open={mapping} onClose={() => setMapping(false)} />
    </Container>
  )
}
