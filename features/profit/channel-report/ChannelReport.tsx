'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useApiFeedback } from "@/hooks/useApiFeedback";

import { Container } from '@/components/layout'
import { Switch } from '@/components/switch/Switch'
import { Card, CardContent } from '@/design-system/cards'
import { Input } from '@/design-system/inputs'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { useScopedExport } from '@/components/export-button/useScopedExport'
import { KpiCardSkeleton } from '@/design-system/loaders'
import ProfitDashboardHeader from '@/features/profit/dashboard/components/ProfitDashboardHeader'
import { TileDetailsModal } from '@/features/profit/dashboard/components/TileDetailsModal'
import { useTilePeriodFilters } from '@/features/profit/dashboard/hooks/useTilePeriodFilters'
import { SellerboardProductsTable } from '@/features/profit/dashboard/SellerboardProductsTable'
import SummaryTiles, { SUMMARY_TILE_GRID, type SummaryTileMetric } from '@/features/profit/dashboard/SummaryTiles'
import { useDebounce } from '@/utils/debounce'
import { currencyForMarketplaceSelection } from '@/utils/marketplaceCurrency'
import { formatNumber } from '@/utils/format'
import { formatDateRangePST, nowInPST, type CurrencyCode } from '@/utils/profitDashboard.util'

import type { ChannelId, ChannelReportParams, ReportBasis } from './channelReport.types'
import { costSections, type BucketDefinition } from './config/buckets'
import { channelHasAds, channelShowsRefunds } from './config/channels'
import { ChannelBreakdown } from './components/ChannelBreakdown'
import { ChannelChips } from './components/ChannelBadges'
import { ChannelMultiSelect } from './components/ChannelMultiSelect'
import { buildChannelProductColumns } from './components/channelProductColumns'
import { ChannelShareBar } from './components/ChannelShareBar'
import { ReportRulesButton } from './components/ReportRulesButton'
import { useChannelConnections, useChannelListings, useChannelReportSummary } from './data/useChannelReportData'
import { combinePeriod, type CombinedPeriod } from './lib/aggregate'
import { formatMoney, NOT_REPORTED } from './lib/format'
import { ReportCurrencyContext } from './lib/money'
import { buildProductRows, countUnlinked, isCancelledOnly, rowBreakdown, type ProductRow } from './lib/productRows'

const STORAGE_KEY = 'profit-channel-report-preset'
const DEFAULT_MARKETPLACES = ['Amazon.ca']
const TIKTOK_DEFAULT_MARKETPLACES = ['Amazon.com']
const CURRENCY_OPTIONS = [
  { value: 'CAD', label: 'CAD' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
]
/** Table-filter option that narrows the table to listings with no master product. */
const UNLINKED_OPTION = { id: '__unlinked', name: 'Only unlinked listings', description: 'SKUs not yet matched to a product', excludeFromAll: true, separatorBefore: true }
/** The Live Report always reads Business Report data (orders by order date). */
const REPORT_BASIS: ReportBasis = 'business'
const PAGE_SIZE = 8

/** The channel's listing ids under a table row (a listing row is its own). */
const listingIdsOf = (row?: ProductRow): string[] => (!row ? [] : row.key.startsWith('listing:') ? [row.key.slice('listing:'.length)] : (row.children ?? []).flatMap(listingIdsOf))
const NO_CHANNELS: ChannelId[] = []
/** Tile cells the Live Report leaves out. */
const HIDDEN_TILE_METRICS: SummaryTileMetric[] = ['refunds', 'secondary']
/** The same, for a channel that shows refunds apart from sales. */
const HIDDEN_TILE_METRICS_WITH_REFUNDS: SummaryTileMetric[] = ['secondary']

/** What the breakdown modal shows: a period tile or a products-table row. */
interface BreakdownTarget {
  title: string
  dateRange: string
  data: CombinedPeriod
  /** Cost sections; defaults to every bucket. */
  sections?: BucketDefinition[]
}

/**
 * True while a query has data on the way: fetching, or about to start (a query that just stopped being skipped is
 * uninitialized for one render). A skipped query (no channel selected) stays uninitialized and is not pending.
 */
const isPending = (query: { isFetching: boolean; isUninitialized: boolean }, skipped = false) =>
  query.isFetching || (query.isUninitialized && !skipped)

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((item) => b.includes(item))

/** One channel's Live Report (a tab of the screen): every figure on it is for `channel` alone. */
export const ChannelReport: React.FC<{ channel: ChannelId }> = ({ channel }) => {
  // ──────────────────────────────
  // Filters (draft until Apply Filters)
  // ──────────────────────────────

  const period = useTilePeriodFilters({ storageKey: STORAGE_KEY })
  const toast = useApiFeedback();
  const { data: connectionsData, isLoading: connectionsLoading } = useChannelConnections()
  const connections = connectionsData ?? []
  // Stable while loading, so the selections derived from it do not change on every render
  const connectedChannels = useMemo(() => [channel], [channel])

  // null until the user picks channels: every connected channel, as soon as the connections arrive
  const [draftSelection, setDraftChannels] = useState<ChannelId[] | null>(null)
  const [appliedSelection, setAppliedChannels] = useState<ChannelId[] | null>(null)
  const draftChannels = draftSelection ?? connectedChannels
  const appliedChannels = appliedSelection ?? connectedChannels
  // TikTok syncs the US shop only, so its tab opens on the US marketplace and USD
  const defaultMarketplaces = channel === 'tiktok' ? TIKTOK_DEFAULT_MARKETPLACES : DEFAULT_MARKETPLACES
  const defaultCurrency: CurrencyCode = channel === 'tiktok' ? 'USD' : 'CAD'
  const [draftMarketplaces, setDraftMarketplaces] = useState<string[]>(defaultMarketplaces)
  const [appliedMarketplaces, setAppliedMarketplaces] = useState<string[]>(defaultMarketplaces)
  const [draftCurrency, setDraftCurrency] = useState<CurrencyCode>(defaultCurrency)
  const [appliedCurrency, setAppliedCurrency] = useState<CurrencyCode>(defaultCurrency)

  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearch = useDebounce(searchTerm, 300)

  const filterPending =
    period.isDirty ||
    !sameSet(draftChannels, appliedChannels) ||
    !sameSet(draftMarketplaces, appliedMarketplaces) ||
    draftCurrency !== appliedCurrency

  // Picking one marketplace switches the currency to its own, as on the Settlement Report; the user can still change it
  const changeMarketplaces = useCallback(
    (value: string[]) => {
      setDraftMarketplaces(value)
      const currency = currencyForMarketplaceSelection(value, draftCurrency)
      if (CURRENCY_OPTIONS.some((option) => option.value === currency)) setDraftCurrency(currency as CurrencyCode)
    },
    [draftCurrency],
  )

  const applyFilters = useCallback(() => {
    period.apply()
    setAppliedChannels([...draftChannels])
    setAppliedMarketplaces([...draftMarketplaces])
    setAppliedCurrency(draftCurrency)
  }, [period, draftChannels, draftMarketplaces, draftCurrency])

  // ──────────────────────────────
  // Data
  // ──────────────────────────────

  const baseParams = {
    channels: appliedChannels,
    marketplaces: appliedMarketplaces,
    currency: appliedCurrency,
    basis: REPORT_BASIS,
  }
  const noChannels = appliedChannels.length === 0
  const tilePeriods = period.currentPreset.tiles.map((tile) => tile.apiPeriod as string)

  const summaryParams: ChannelReportParams = period.isCustom
    ? { ...baseParams, startDate: period.appliedRange?.startDate, endDate: period.appliedRange?.endDate }
    : { ...baseParams, periods: tilePeriods }

  const summaryQuery = useChannelReportSummary(summaryParams, { skip: noChannels })
  const summary = summaryQuery.data
  const summaryFetching = connectionsLoading || isPending(summaryQuery, noChannels)

  const listingsQuery = useChannelListings(
    {
      ...baseParams,
      startDate: period.selectedTileRange.startDate,
      endDate: period.selectedTileRange.endDate,
    },
    { skip: noChannels },
  )
  // Walmart's products table leaves out cancelled sales, and every channel leaves out rows with nothing sold, no ad spend and nothing cancelled; the tiles still count them
  const listings = useMemo(() => {
    const data = listingsQuery.data
    if (!data) return data
    const isWalmart = (listing: (typeof data.listings)[number]) => listing.channel === 'walmart'
    return {
      ...data,
      listings: data.listings
        .filter((listing) => !(isWalmart(listing) && listing.units === 0 && !listing.buckets.sales?.amount))
        .filter((listing) => isWalmart(listing) || listing.cancelled || listing.units !== 0 || listing.buckets.sales?.amount || listing.buckets.ads?.amount)
        .map((listing) => (isWalmart(listing) ? { ...listing, cancelled: undefined } : listing)),
    }
  }, [listingsQuery.data])
  const listingsFetching = connectionsLoading || isPending(listingsQuery, noChannels)

  const periods = useMemo(() => {
    const map = new Map<string, CombinedPeriod>()
    summary?.forEach((item) => map.set(item.period, combinePeriod(item, appliedChannels)))
    return map
  }, [summary, appliedChannels])

  const tiles = useMemo(() => {
    const now = nowInPST()
    return period.currentPreset.tiles.map((tile) => {
      const range = tile.getDateRange(now)
      return { tile, dateRange: formatDateRangePST(range.startDate, range.endDate), data: periods.get(tile.apiPeriod) }
    })
  }, [period.currentPreset, periods])

  // ──────────────────────────────
  // Products table (table-local filters apply immediately)
  // ──────────────────────────────

  const [groupListings, setGroupListings] = useState(true)
  const [tableChannels, setTableChannels] = useState<ChannelId[]>(appliedChannels)
  const [onlyUnlinked, setOnlyUnlinked] = useState(false)
  const [tableSearch, setTableSearch] = useState('')
  const debouncedTableSearch = useDebounce(tableSearch, 300)

  useEffect(() => {
    setTableChannels(appliedChannels)
    setOnlyUnlinked(false)
  }, [appliedChannels])

  const multiChannel = appliedChannels.length > 1

  const rows = useMemo(() => {
    if (!listings) return []
    const channels = tableChannels.length ? tableChannels : appliedChannels
    const byPageSearch = buildProductRows(listings, {
      channels,
      onlyUnlinked,
      search: debouncedSearch,
      group: true,
      groupListings: groupListings && multiChannel,
    })
    if (!debouncedTableSearch.trim()) return byPageSearch
    const tableIds = new Set(
      buildProductRows(listings, { channels, onlyUnlinked, search: debouncedTableSearch, group: false }).map(
        (row) => row.key,
      ),
    )
    // Keep a row when it, or one of the rows under it (products of a parent, linked listings), matches the table search
    const matches = (row: ProductRow): boolean => tableIds.has(row.key) || Boolean(row.children?.some(matches))
    return byPageSearch.filter(matches)
  }, [listings, tableChannels, appliedChannels, onlyUnlinked, debouncedSearch, debouncedTableSearch, groupListings, multiChannel])

  const unlinkedCount = countUnlinked(rows)
  const money = useCallback((amount: number | null) => formatMoney(amount, appliedCurrency), [appliedCurrency])

  // ──────────────────────────────
  // Breakdown modal (tiles and table rows share it)
  // ──────────────────────────────

  const [details, setDetails] = useState<BreakdownTarget | null>(null)

  const openTileDetails = useCallback(
    (tileId: string) => {
      const item = tiles.find((entry) => entry.tile.id === tileId)
      if (item?.data) setDetails({ title: item.tile.label, dateRange: item.dateRange, data: item.data })
    },
    [tiles],
  )

  // A channel without ad spend (Walmart live data) shows no ads field on its tiles, table or breakdowns
  const showAds = channelHasAds(channel)
  // Only channels that report cancelled sales (Wayfair) send any: the column appears when a listing has one
  const showCancelled = Boolean(listings?.listings.some((listing) => listing.cancelled))
  // Walmart reports the sales tax of each listing: shown apart from profit
  const showTax = Boolean(listings?.listings.some((listing) => listing.tax !== undefined))
  const withoutAds = (sections: BucketDefinition[]) => (showAds ? sections : sections.filter((bucket) => bucket.id !== 'ads'))
  const showRefunds = channelShowsRefunds(channel)
  // "1 · $79.77": refunded orders and what they cost, shown apart from sales
  const refundsLabel = (data: CombinedPeriod | null | undefined) => {
    const cost = data?.buckets.refund.total
    return `${formatNumber(data?.refunds ?? 0, 0)}${cost ? ` · ${money(Math.abs(cost))}` : ''}`
  }
  const tileMetrics = useMemo(() => {
    const hidden = showRefunds ? HIDDEN_TILE_METRICS_WITH_REFUNDS : HIDDEN_TILE_METRICS
    return showAds ? hidden : [...hidden, 'advCost' as const]
  }, [showAds, showRefunds])

  const { selectedTile, selectedTileRange } = period
  const openRowDetails = useCallback(
    (row: ProductRow) =>
      setDetails({
        title: row.title,
        dateRange: `${selectedTile.label} · ${formatDateRangePST(selectedTileRange.startDate, selectedTileRange.endDate)}`,
        data: rowBreakdown(row, selectedTile.apiPeriod),
        sections: withoutAds(costSections({ listing: true, refunds: showRefunds, tax: row.tax !== null })),
      }),
    [selectedTile, selectedTileRange, showAds, showRefunds],
  )

  // `toast` is a new object every render; only its (stable) `info` callback may be a dependency, or `columns`
  // changes each render, the table re-sorts, reports a new view, and the screen re-renders forever.
  const toastInfo = toast.info
  const columns = useMemo(
    () =>
      buildChannelProductColumns({
        onLinkProduct: (row: ProductRow) =>
          toastInfo(`Linking "${row.listing?.channelSku}" to a product arrives with the API phase.`),
        onShowDetails: openRowDetails,
        showAds,
        showCancelled,
        showTax,
        showRefunds,
      }),
    [openRowDetails, toastInfo, showAds, showCancelled, showTax, showRefunds],
  )

  // Excel export of the products table, with the same filters the table shows
  const exportFilters = {
    ...baseParams,
    channels: tableChannels.length ? tableChannels : appliedChannels,
    startDate: period.selectedTileRange.startDate,
    endDate: period.selectedTileRange.endDate,
    onlyUnlinked,
    search: debouncedTableSearch || debouncedSearch,
  }
  // The table sorts and pages in the browser, so the export is told which listings the chosen pages hold, in the table's order
  const [tableView, setTableView] = useState<{ keys: string[]; page: number }>({ keys: [], page: 1 })
  const channelExport = useScopedExport({
    report: 'channel-report-listings',
    filters: exportFilters,
    noun: 'channel report export',
    paging: { page: tableView.page, limit: PAGE_SIZE, totalRecords: tableView.keys.length, totalPages: Math.ceil(tableView.keys.length / PAGE_SIZE) },
    resolve: (scope) => {
      const keys = scope.mode === 'all' ? tableView.keys : tableView.keys.slice((scope.fromPage - 1) * scope.pageSize, scope.toPage * scope.pageSize)
      const rowByKey = new Map(rows.map((row) => [row.key, row]))
      return { filters: { ...exportFilters, listingIds: keys.flatMap((key) => listingIdsOf(rowByKey.get(key))) }, scope: { mode: 'all' } }
    },
  })

  // Raw Walmart lines, returns and refunds of the range with how the report treats each: for checking against Seller Center
  const walmartRawExport = useScopedExport({
    report: 'channel-report-walmart-raw',
    filters: { marketplaces: appliedMarketplaces, startDate: period.selectedTileRange.startDate, endDate: period.selectedTileRange.endDate },
    noun: 'Walmart audit export',
  })

  const tableFilterValue = onlyUnlinked ? [...tableChannels, UNLINKED_OPTION.id] : tableChannels
  const handleTableFilterChange = (value: string[]) => {
    setOnlyUnlinked(value.includes(UNLINKED_OPTION.id))
    setTableChannels(value.filter((id) => id !== UNLINKED_OPTION.id))
  }

  // ──────────────────────────────
  // Render
  // ──────────────────────────────

  return (
    <ReportCurrencyContext.Provider value={appliedCurrency}>
    <div className="w-full">
      <Container size="full">
        {/* One line: search takes the room the filters leave, every control sits next to it */}
        <ProfitDashboardHeader
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          searchWidth="flex-1 min-w-[180px]"
          dateRange={period.dateRangeValue}
          datePresets={period.datePresets}
          keepOpenPresetIds={period.keepOpenPresetIds}
          onDateRangeChange={period.onDateRangeChange}
          datePickerKey={period.datePickerKey}
          marketplaces={draftMarketplaces}
          onMarketplacesChange={changeMarketplaces}
          currency={draftCurrency}
          onCurrencyChange={(value) => setDraftCurrency(value as CurrencyCode)}
          currencyOptions={CURRENCY_OPTIONS}
          paddingClassName="py-4"
          onFilter={applyFilters}
          filterPending={filterPending}
          actions={<ReportRulesButton channel={channel} />}
        />

        {/* Period tiles */}
        <div
          className={SUMMARY_TILE_GRID}
        >
          {tiles.map(({ tile, dateRange, data }) => {
            if (summaryFetching) {
              return (
                <Card key={tile.id} className="bg-surface border border-border min-w-0 flex flex-col">
                  <CardContent className="p-4 flex-1">
                    <KpiCardSkeleton />
                  </CardContent>
                </Card>
              )
            }

            const ads = data?.buckets.ads.total ?? null

            return (
              <Card
                key={tile.id}
                className={`bg-surface border border-border cursor-pointer transition-shadow hover:shadow-md min-w-0 flex flex-col ${
                  period.selectedTile.id === tile.id ? 'ring-2 ring-primary-600' : ''
                }`}
                onClick={() => period.setSelectedTileId(tile.id)}
              >
                <CardContent className="p-4 break-words min-w-0 flex-1 flex flex-col">
                  <SummaryTiles
                    period={{
                      id: tile.id,
                      label: tile.label,
                      dateRange,
                      salesRevenue: data?.sales ?? 0,
                      salesCount: formatNumber(data?.orders ?? 0, 0),
                      ordersUnitCount: formatNumber(data?.units ?? 0, 0),
                      totalRefundsCount: data?.refunds ?? 0,
                      refundsDisplay: showRefunds ? refundsLabel(data) : undefined,
                      taxDisplay: data?.buckets.tax.total != null ? money(data.buckets.tax.total) : undefined,
                      margin: data?.margin ?? 0,
                    }}
                    formatAmount={money}
                    showTooltips={false}
                    salesChange={data?.salesChangePct ?? null}
                    salesFooter={
                      data && (
                        <ChannelShareBar shares={data.shares} className="mt-2" />
                      )
                    }
                    advertisingDisplay={ads === null ? NOT_REPORTED : money(ads)}
                    hiddenMetrics={tileMetrics}
                    showNetProfit={false}
                    moreLabel="See breakdown"
                    setSelectedPeriodForDetails={openTileDetails}
                  />
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Products */}
        <Card className="overflow-visible">
          <CardContent className="p-0">
            <div className="flex items-center justify-between px-6 pt-4 pb-3 border-b border-border flex-wrap gap-3">
              <div className="flex items-center gap-4 flex-wrap">
                <h2 className="text-lg font-semibold text-text-primary">{period.selectedTile.label}</h2>
                <span className="px-4 py-1.5 text-sm font-medium rounded bg-primary-600 text-white">Products</span>
                {multiChannel && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-border rounded-lg cursor-pointer">
                    <Switch checked={groupListings} onCheckedChange={setGroupListings} aria-label="Group linked listings" />
                    Group linked listings
                  </label>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {multiChannel && (
                  <ChannelMultiSelect
                    prefix="Channel:"
                    channels={appliedChannels}
                    value={tableFilterValue}
                    onChange={handleTableFilterChange}
                    extraOptions={[UNLINKED_OPTION]}
                  />
                )}
                <div className="flex items-center gap-2">
                  <RowActionsMenu
                    label="products table"
                    items={[
                      {
                        key: 'export-excel',
                        label: 'Export Excel',
                        onSelect: channelExport.request,
                        disabled: noChannels || channelExport.isExporting,
                        disabledReason: channelExport.isExporting ? 'An export is being prepared…' : undefined,
                      },
                      ...(appliedChannels.includes('walmart')
                        ? [
                            {
                              key: 'export-walmart-raw',
                              label: 'Export Walmart audit data',
                              onSelect: walmartRawExport.request,
                              disabled: walmartRawExport.isExporting,
                              disabledReason: walmartRawExport.isExporting ? 'An export is being prepared…' : undefined,
                            },
                          ]
                        : []),
                    ]}
                  />
                  {channelExport.modal}
                  <div className="relative w-[220px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <Input
                      type="text"
                      placeholder="Search any channel SKU"
                      value={tableSearch}
                      onChange={(event) => setTableSearch(event.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-surface border border-border rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6">
              <SellerboardProductsTable
                key={`${appliedChannels.join()}|${period.selectedTile.id}|${tableFilterValue.join()}|${groupListings}`}
                products={rows as any}
                isLoading={listingsFetching && !listings}
                isFetching={listingsFetching}
                columns={columns}
                getRowKey={(row: ProductRow) => row.key}
                getRowClassName={(row: ProductRow) => (isCancelledOnly(row) ? 'bg-danger-50 text-text-secondary' : undefined)}
                pageSize={PAGE_SIZE}
                onViewChange={(view) =>
                  setTableView((current) =>
                    current.page === view.page && current.keys.length === view.keys.length && current.keys.every((key, i) => key === view.keys[i])
                      ? current
                      : view,
                  )
                }
                searchTerm={debouncedTableSearch || debouncedSearch}
                emptyMessage="No listings match these filters."
                footerContent={({ to, total }) => (
                  <>
                    Showing {to} of {total} products
                    {unlinkedCount > 0 && <> · {unlinkedCount} unlinked listings need a product match</>}
                    {' · '}
                    <b>{NOT_REPORTED}</b> = channel doesn&apos;t report this cost (not counted as $0)
                  </>
                )}
              />
            </div>
          </CardContent>
        </Card>

        {details && (
          <TileDetailsModal
            isOpen
            onClose={() => setDetails(null)}
            periodLabel={details.title}
            dateRange={details.dateRange}
            data={details.data}
            currency={appliedCurrency}
            headerExtra={<ChannelChips channels={details.data.channels} className="mt-2" />}
            renderBody={(data: CombinedPeriod) => (
              <ChannelBreakdown period={data} sections={details.sections ?? withoutAds(costSections({ listing: false, refunds: showRefunds, tax: true }))} />
            )}
          />
        )}
      </Container>
    </div>
    </ReportCurrencyContext.Provider>
  )
}

export default ChannelReport
