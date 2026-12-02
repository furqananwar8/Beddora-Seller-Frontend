'use client'

import { singleMarketplaceCode } from '@/utils/marketplaces'
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { useSearchParams } from 'next/navigation'

import { Container } from '@/components/layout'

import {
  Card,
  CardContent,
} from '@/design-system/cards'

import { KpiCardSkeleton } from '@/design-system/loaders'

import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setFilters } from '@/store/profit.slice'

import { useGetAccountsQuery } from '@/services/api/accounts.api'

import { useDebounce } from '@/utils/debounce'

import {
  useGetProfitByProductQuery,
  useGetProfitByOrderItemsQuery,
  PeriodSummary,
  PeriodSummaryPeriod,
  type ProductGrouping,
} from '@/services/api/profit.api'

import { useSettlementTileStream } from './useSettlementTileStream'
import { SellerboardProductsTable } from './SellerboardProductsTable'
import { RowActionsMenu } from '@/components/row-actions-menu/RowActionsMenu'
import { TableSearchInput } from './components/TableSearchInput'
import { GroupByMenu } from './components/GroupByMenu'
import { useSkuManagers } from '../pm-incentive/useSkuManagers'
import { useGetProductManagersQuery, skusOn } from '@/services/api/productManagers.api'
import { MultiSelectInput } from '@/components/multi-select-input/MultiSelectInput'
import { ProfitOverviewBanner } from './components/ProfitOverviewBanner'
import { useReportExport } from '@/hooks/useReportExport'
import { OrderItemsTable } from './OrderItemsTable'
import { TileDetailsModal } from './components/TileDetailsModal'


import SummaryTiles, { SUMMARY_TILE_GRID } from './SummaryTiles'

import { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'

import ProfitDashboardHeader from '../dashboard/components/ProfitDashboardHeader'

import {
  ALL_MARKETPLACES,
  PRESET_STORAGE_KEY,
  tilePresets,
  nowInPST,
  formatDateRangePST,
  getRollingDateRangePST,
  getSingleDayPST,
  TIMEZONE,
  startOfMonthPST,
  endOfMonthPST,
  startOfWeekPST,
  endOfWeekPST,
  type CurrencyCode,
  type DashboardTab,
  type TableView,
  type TilePreset,
} from '@/utils/profitDashboard.util'
import ChartTab from './ChartTab'
import MapTab from './MapTab'
import PLTab from './PLTab'
import TrendsTab from './TrendsTab'

/** The "Profit Overview" banner above the tiles is hidden; its code is kept. */
const SHOW_OVERVIEW_BANNER = false

const CUSTOM_RANGE_STORAGE_KEY = 'profit_custom_tile_range'

const MARKETPLACE_CURRENCY_MAP: Record<any, any> = {
  'amazon.ca': 'CAD',
  'canada': 'CAD',
  'ca': 'CAD',

  'amazon.com': 'USD',
  'usa': 'USD',
  'us': 'USD',

  'amazon.com.mx': 'EUR',
  'amazon.mx': 'EUR',
  'mexico': 'EUR',
  'mx': 'EUR',
}

const getDefaultCurrencyForMarketplaces = (
  marketplaces: string[],
  fallback: CurrencyCode = 'CAD'
): CurrencyCode => {
  if (!marketplaces || marketplaces.length === 0) return fallback

  const primary = marketplaces[0].trim().toLowerCase()

  if (MARKETPLACE_CURRENCY_MAP[primary] ) {
    return MARKETPLACE_CURRENCY_MAP[primary] 
  }

  const matchedKey = Object.keys(MARKETPLACE_CURRENCY_MAP).find((key: any) =>
    primary.includes(key)
  )

  return matchedKey ? MARKETPLACE_CURRENCY_MAP[matchedKey] : fallback
}

// ════════════════════════════════════════════════════════
// ProfitDashboardScreen
// ════════════════════════════════════════════════════════

export const ProfitDashboardScreen: React.FC = () => {
  const dispatch = useAppDispatch()
  const profitFilters = useAppSelector((state) => state.profit.filters)

  const { data: accountsData } = useGetAccountsQuery()

  const searchParams = useSearchParams()
  const activeTab = (searchParams?.get('tab') as DashboardTab) || 'tiles'

  // ──────────────────────────────
  // Shared state (passed to tabs)
  // ──────────────────────────────

  const [appliedMarketplaces, setAppliedMarketplaces] = useState<string[]>(['Amazon.ca'])
  // One marketplace picked: its FBA stock only; otherwise summed over every marketplace
  const fbaStockScope = useMemo(() => ({ marketplace: singleMarketplaceCode(appliedMarketplaces) }), [appliedMarketplaces])
  const managersOfSku = useSkuManagers()
  const { data: productManagers } = useGetProductManagersQuery()
  // null = every manager (the default): nothing is filtered out, so SKUs that have no manager yet stay in the table too
  const [pmManagerIds, setPmManagerIds] = useState<string[] | null>(null)
  const pmManagerOptions = useMemo(
    () => (productManagers ?? []).map((manager) => ({ id: manager.id, name: manager.name })),
    [productManagers],
  )
  const [appliedCurrency, setAppliedCurrency] = useState<CurrencyCode>('CAD')

  // ──────────────────────────────
  // Tiles-only state
  // ──────────────────────────────

  const [tableView, setTableView] = useState<TableView>('products')

  const [searchTerm, setSearchTerm] = useState('')
  const debouncedSearchTerm = useDebounce(searchTerm, 300)

  const [groupBy, setGroupBy] = useState<ProductGrouping>('parent')
  const [splitByMarketplace, setSplitByMarketplace] = useState(false)

  // Synchronous restoration of preset ID from localStorage
  const [appliedPresetId, setAppliedPresetId] = useState<string>(() => {
    if (typeof window === 'undefined') return tilePresets[2].id
    try {
      const saved = localStorage.getItem(PRESET_STORAGE_KEY)
      if (saved && (tilePresets.some((p) => p.id === saved) || saved === 'custom')) {
        return saved
      }
    } catch {
      // ignore storage errors
    }
    return tilePresets[2].id
  })

  const [draftPresetId, setDraftPresetId] = useState<string>(() => {
    if (typeof window === 'undefined') return tilePresets[2].id
    try {
      const saved = localStorage.getItem(PRESET_STORAGE_KEY)
      if (saved && (tilePresets.some((p) => p.id === saved) || saved === 'custom')) {
        return saved
      }
    } catch {
      // ignore storage errors
    }
    return tilePresets[2].id
  })

  // Synchronous restoration of custom date ranges from localStorage
  const [appliedCustomTileRange, setAppliedCustomTileRange] = useState<{
    startDate: string
    endDate: string
  } | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      const savedRange = localStorage.getItem(CUSTOM_RANGE_STORAGE_KEY)
      if (savedRange) return JSON.parse(savedRange)
    } catch {
      // ignore storage errors
    }
    return null
  })

  const [draftCustomTileRange, setDraftCustomTileRange] = useState<{
    startDate: string
    endDate: string
  } | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      const savedRange = localStorage.getItem(CUSTOM_RANGE_STORAGE_KEY)
      if (savedRange) return JSON.parse(savedRange)
    } catch {
      // ignore storage errors
    }
    return null
  })

  const [draftMarketplaces, setDraftMarketplaces] = useState<string[]>(['Amazon.ca'])
  const [draftCurrency, setDraftCurrency] = useState<CurrencyCode>('CAD')

  const [tileDatePickerKey, setTileDatePickerKey] = useState(0)

  // Tile selection
  const [selectedTileId, setSelectedTileId] = useState<string>('yesterday')
  const [selectedPeriodForDetails, setSelectedPeriodForDetails] = useState<string | null>(null)

  // suppress unused lint for PST helpers kept for future use
  void TIMEZONE
  void startOfMonthPST
  void endOfMonthPST
  void startOfWeekPST
  void endOfWeekPST

  // ──────────────────────────────
  // Default account
  // ──────────────────────────────

  useEffect(() => {
    if (!profitFilters.accountId && accountsData?.length) {
      dispatch(setFilters({ ...profitFilters, accountId: accountsData[0].id }))
    }
  }, [accountsData, dispatch, profitFilters])

  const effectiveAccountId = profitFilters.accountId || accountsData?.[0]?.id

  // ──────────────────────────────
  // Shared marketplace / currency handlers for tab containers
  // ──────────────────────────────

  const handleSharedMarketplacesChange = useCallback((value: string[]) => {
    setAppliedMarketplaces(value)
    const newCurrency = getDefaultCurrencyForMarketplaces(value, appliedCurrency)
    setAppliedCurrency(newCurrency)
  }, [appliedCurrency])

  const handleSharedCurrencyChange = useCallback((value: CurrencyCode) => {
    setAppliedCurrency(value)
  }, [])

  // ──────────────────────────────
  // Draft marketplace handler (Tiles Header)
  // ──────────────────────────────

  const handleDraftMarketplacesChange = useCallback((marketplaces: string[]) => {
    setDraftMarketplaces(marketplaces)
    const newCurrency = getDefaultCurrencyForMarketplaces(marketplaces, draftCurrency)
    setDraftCurrency(newCurrency)
  }, [draftCurrency])

  // ──────────────────────────────
  // Custom applied preset
  // ──────────────────────────────

  const appliedCustomPreset = useMemo<TilePreset>(() => {
    const range = appliedCustomTileRange || getRollingDateRangePST(7)
    return {
      id: 'custom',
      label: 'Custom range',
      tiles: [
        {
          id: 'custom-range',
          label: formatDateRangePST(range.startDate, range.endDate),
          apiPeriod: 'CUSTOM' as PeriodSummaryPeriod,
          getDateRange: () => range,
        },
      ],
    }
  }, [appliedCustomTileRange])

  // ──────────────────────────────
  // Custom draft preset
  // ──────────────────────────────

  const draftCustomPreset = useMemo<TilePreset>(() => {
    const range = draftCustomTileRange || getRollingDateRangePST(7)
    return {
      id: 'custom',
      label: 'Custom range',
      tiles: [
        {
          id: 'custom-range',
          label: formatDateRangePST(range.startDate, range.endDate),
          apiPeriod: 'CUSTOM' as PeriodSummaryPeriod,
          getDateRange: () => range,
        },
      ],
    }
  }, [draftCustomTileRange])

  // ──────────────────────────────
  // Current applied preset
  // ──────────────────────────────

  const currentPreset = useMemo(
    () =>
      appliedPresetId === 'custom'
        ? appliedCustomPreset
        : tilePresets.find((p) => p.id === appliedPresetId) || tilePresets[0],
    [appliedPresetId, appliedCustomPreset],
  )

  // ──────────────────────────────
  // Current draft preset
  // ──────────────────────────────

  const currentDraftPreset = useMemo(
    () =>
      draftPresetId === 'custom'
        ? draftCustomPreset
        : tilePresets.find((p) => p.id === draftPresetId) || tilePresets[0],
    [draftPresetId, draftCustomPreset],
  )

  void currentDraftPreset

  // ──────────────────────────────
  // Select first tile when preset changes
  // ──────────────────────────────

  useEffect(() => {
    if (currentPreset?.tiles?.[0]?.id) {
      setSelectedTileId(currentPreset.tiles[0].id)
    }
  }, [currentPreset])

  // ──────────────────────────────
  // Profit summary — standard presets
  // ──────────────────────────────

  // The cards stream in one by one (same endpoint family as the settlement report, over `getPeriodTile`)
  const isCustomRange = appliedPresetId === 'custom'
  const cardStream = useSettlementTileStream(
    !effectiveAccountId || (isCustomRange && !(appliedCustomTileRange?.startDate && appliedCustomTileRange?.endDate))
      ? null
      : {
          source: 'dashboard',
          accountId: effectiveAccountId,
          marketplaces: appliedMarketplaces.length ? appliedMarketplaces : ALL_MARKETPLACES,
          currency: appliedCurrency,
          ...(isCustomRange
            ? { startDate: appliedCustomTileRange?.startDate, endDate: appliedCustomTileRange?.endDate }
            : { preset: appliedPresetId }),
        },
  )
  const isFetchingActive = cardStream.isFetching
  // Only the overview banner (hidden) reads this
  const activeSummaryData: any = undefined

  // ──────────────────────────────
  // Period map
  // ──────────────────────────────

  const periodMap = cardStream.tiles as Map<string, any>

  // ──────────────────────────────
  // Tile detail data
  // ──────────────────────────────

  const getPeriodDetailData = useCallback(
    (tileId: string) => {
      const tile = currentPreset.tiles.find((item) => item.id === tileId)
      if (!tile) return undefined

      const apiPeriod = periodMap.get(tile.apiPeriod)
      if (!apiPeriod) return undefined

      return {
        currency: apiPeriod.currency || appliedCurrency,
        salesRevenue: Number(apiPeriod.salesRevenue ?? 0),
        salesCount: Number(apiPeriod.salesCount ?? 0),
        ordersUnitCount: Number(apiPeriod.ordersUnitCount ?? 0),
        totalPromo: Number(apiPeriod.totalPromo ?? 0),
        advertisingCost: Number(apiPeriod.advertisingCost ?? 0),
        advertisingSales: Number(apiPeriod.advertisingSales ?? 0),
        advertisingDetails: {
          sponsoredProducts: Number(apiPeriod.advertisingDetails?.sponsoredProducts ?? 0),
          sponsoredBrandsVideo: Number(apiPeriod.advertisingDetails?.sponsoredBrandsVideo ?? 0),
          sponsoredDisplay: Number(apiPeriod.advertisingDetails?.sponsoredDisplay ?? 0),
          sponsoredBrands: Number(apiPeriod.advertisingDetails?.sponsoredBrands ?? 0),
        },
        totalRefunds: Number(apiPeriod.totalRefunds ?? 0),
        totalRefundsCount: Number(apiPeriod.totalRefundsCount ?? 0),
        refundCost: Number(apiPeriod.refundCost ?? 0),
        refundPercentage: Number(apiPeriod.refundPercentage ?? 0),
        refundDetails: {
          refundedAmount: Number(apiPeriod.refundDetails?.refundedAmount ?? 0),
          refundCommission: Number(apiPeriod.refundDetails?.refundCommission ?? 0),
          promotion: Number(apiPeriod.refundDetails?.promotion ?? 0),
          valueOfReturnedItems: Number(apiPeriod.refundDetails?.valueOfReturnedItems ?? 0),
          refundedReferralFee: Number(apiPeriod.refundDetails?.refundedReferralFee ?? 0),
        },
        totalFees: Number(apiPeriod.totalFees ?? 0),
        amazonFeeDetails: {
          fbaStorageFee: Number(apiPeriod.amazonFeeDetails?.fbaStorageFee ?? 0),
          fbaPerUnitFulfillmentFee: Number(apiPeriod.amazonFeeDetails?.fbaPerUnitFulfillmentFee ?? 0),
          referralFee: Number(apiPeriod.amazonFeeDetails?.referralFee ?? 0),
          dealParticipationFee: Number(apiPeriod.amazonFeeDetails?.dealParticipationFee ?? 0),
          dealPerformanceFee: Number(apiPeriod.amazonFeeDetails?.dealPerformanceFee ?? 0),
          fbaDisposalFee: Number(apiPeriod.amazonFeeDetails?.fbaDisposalFee ?? 0),
          salesTaxCollectionFee: Number(apiPeriod.amazonFeeDetails?.salesTaxCollectionFee ?? 0),
          reversalReimbursement: Number(apiPeriod.amazonFeeDetails?.reversalReimbursement ?? 0),
          other: Number(apiPeriod.amazonFeeDetails?.other ?? 0),
          feeTax: apiPeriod.amazonFeeDetails?.feeTax,
        },
        totalCOGS: Number(apiPeriod.totalCOGS ?? 0),
        totalExpenses: Number(apiPeriod.totalExpenses ?? 0),
        grossProfit: Number(apiPeriod.grossProfit ?? 0),
        estimatedPayout: Number(apiPeriod.estimatedPayout ?? 0),
        estimatedStorageFee: Number(apiPeriod.estimatedStorageFee ?? 0),
        longTermStorageFee: Number(apiPeriod.longTermStorageFee ?? 0),
        netProfit: Number(apiPeriod.netProfit ?? 0),
        margin: Number(apiPeriod.margin ?? 0),
        realACOS: Number(apiPeriod.realACOS ?? 0),
        roi: Number(apiPeriod.roi ?? 0),
        _apiPeriod: apiPeriod,
      }
    },
    [currentPreset, periodMap, appliedCurrency],
  )

  // ──────────────────────────────
  // Period cards data
  // ──────────────────────────────

  const periodCardsData = useMemo(() => {
    const now = nowInPST()
    return currentPreset.tiles.map((tile) => {
      const period = periodMap.get(tile.apiPeriod)
      const range = tile.getDateRange(now)
      return {
        id: tile.id,
        label: tile.label,
        dateRange: formatDateRangePST(range.startDate, range.endDate),
        salesRevenue: Number(period?.salesRevenue ?? 0),
        salesCount: Number(period?.salesCount ?? 0),
        ordersUnitCount: Number(period?.ordersUnitCount ?? 0),
        totalFees: Number(period?.totalFees ?? 0),
        totalRefunds: Number(period?.totalRefunds ?? 0),
        totalRefundsCount: Number(period?.totalRefundsCount ?? 0),
        refundCost: Number(period?.refundCost ?? 0),
        totalCOGS: Number(period?.totalCOGS ?? 0),
        totalExpenses: Number(period?.totalExpenses ?? 0),
        totalPromo: Number(period?.totalPromo ?? 0),
        advertisingCost: Number(period?.advertisingCost ?? 0),
        advertisingSales: Number(period?.advertisingSales ?? 0),
        grossProfit: Number(period?.grossProfit ?? 0),
        estimatedPayout: Number(period?.estimatedPayout ?? 0),
        estimatedStorageFee: Number(period?.estimatedStorageFee ?? 0),
        netProfit: Number(period?.netProfit ?? 0),
        margin: Number(period?.margin ?? 0),
        realACOS: Number(period?.realACOS ?? 0),
        roi: Number(period?.roi ?? 0),
        refundPercentage: Number(period?.refundPercentage ?? 0),
        // A card shows its skeleton until it arrives; the cards that have arrived are already there
        isFetching: isFetchingActive && !period,
      }
    })
  }, [currentPreset, periodMap, isFetchingActive])

  // ──────────────────────────────
  // Selected tile
  // ──────────────────────────────

  const selectedTileConfig = currentPreset.tiles.find((tile) => tile.id === selectedTileId)

  const selectedTileRange = useMemo(() => {
    const now = nowInPST()
    return selectedTileConfig ? selectedTileConfig.getDateRange(now) : getSingleDayPST(1)
  }, [selectedTileConfig])

  // ──────────────────────────────
  // Active range for product table (tiles tab)
  // ──────────────────────────────

  const activeRange = useMemo(
    () => ({
      startDate: selectedTileRange.startDate || undefined,
      endDate: selectedTileRange.endDate || undefined,
    }),
    [selectedTileRange],
  )

  // ──────────────────────────────
  // Product query (tiles tab)
  // ──────────────────────────────

  const productQueryFilters = {
    ...profitFilters,
    accountId: effectiveAccountId,
    marketplaces: appliedMarketplaces.length ? appliedMarketplaces : ALL_MARKETPLACES,
    currency: appliedCurrency,
    startDate: activeRange.startDate,
    endDate: activeRange.endDate,
    search: debouncedSearchTerm,
    sku: debouncedSearchTerm,
    groupBy,
    splitByMarketplace,
  }

  const { start: startProductExport, isExporting: productExporting } = useReportExport('profit-by-product')
  // V2: one row per order of each SKU, from the orders' raw transactions
  const { start: startProductOrdersExport, isExporting: productOrdersExporting } = useReportExport('profit-by-product-v2')

  const { data: productData, isFetching: productFetching } = useGetProfitByProductQuery(
    productQueryFilters,
    {
      skip: !effectiveAccountId || tableView === 'order-items' || activeTab !== 'tiles',
    },
  )

  // PM Manager filter: keep rows (or parents with a child) whose SKU is looked after by a selected manager
  const filteredProductData = useMemo(() => {
    if (!pmManagerIds || !Array.isArray(productData)) return productData
    const skus = new Set<string>()
    for (const manager of productManagers ?? []) {
      if (pmManagerIds.includes(manager.id)) skusOn(manager, 'amazon').forEach((sku) => skus.add(sku))
    }
    return (productData as any[]).filter((row) =>
      row.children?.length ? row.children.some((child: any) => skus.has(child.sku)) : skus.has(row.sku),
    )
  }, [productData, productManagers, pmManagerIds])

  // ──────────────────────────────
  // Order items query (tiles tab)
  // ──────────────────────────────

  const { data: orderItemsData, isFetching: orderItemsFetching } =
    useGetProfitByOrderItemsQuery(
      {
        ...profitFilters,
        accountId: effectiveAccountId,
        marketplaces: appliedMarketplaces.length ? appliedMarketplaces : ALL_MARKETPLACES,
        currency: appliedCurrency,
        startDate: activeRange.startDate,
        endDate: activeRange.endDate,
        search: debouncedSearchTerm,
        sku: debouncedSearchTerm,
      },
      {
        skip: !effectiveAccountId || tableView === 'products' || activeTab !== 'tiles',
      },
    )

  // ──────────────────────────────
  // Tile date presets
  // ──────────────────────────────

  const tileDatePresets = useMemo(
    () => [
      ...tilePresets.map((preset) => ({
        id: preset.id,
        label: preset.label,
        getRange: () => {
          const now = nowInPST()
          const ranges = preset.tiles.map((tile) => tile.getDateRange(now))
          const starts = ranges.map((r) => r.startDate).sort()
          const ends = ranges.map((r) => r.endDate).sort()
          return { startDate: starts[0], endDate: ends[ends.length - 1] }
        },
      })),
      {
        id: 'custom',
        label: 'Custom range',
        getRange: () => {
          const range = draftCustomTileRange || getRollingDateRangePST(7)
          return { startDate: range.startDate, endDate: range.endDate }
        },
      },
    ],
    [draftCustomTileRange],
  )

  // ──────────────────────────────
  // Tile date range value
  // ──────────────────────────────

  const tileDateRangeValue = useMemo<DateRangeValue>(() => {
    if (draftPresetId === 'custom') {
      const range = draftCustomTileRange || getRollingDateRangePST(7)
      return { startDate: range.startDate, endDate: range.endDate, presetId: 'custom', periodicity: 'day' }
    }

    const preset = tileDatePresets.find((item) => item.id === draftPresetId)
    const range = preset?.getRange()
    return {
      startDate: range?.startDate ?? null,
      endDate: range?.endDate ?? null,
      presetId: draftPresetId,
      periodicity: 'day',
    }
  }, [draftPresetId, draftCustomTileRange, tileDatePresets])

  // ──────────────────────────────
  // Tile date range change
  // ──────────────────────────────

  const handleTileDateRangeChange = useCallback((range: DateRangeValue) => {
    if (range.presetId && range.presetId !== 'custom') {
      setDraftPresetId(range.presetId)
      setDraftCustomTileRange(null)
      return
    }
    if (range.startDate && range.endDate) {
      setDraftCustomTileRange({ startDate: range.startDate, endDate: range.endDate })
      setDraftPresetId('custom')
    }
  }, [])

  // ──────────────────────────────
  // Apply tile filters
  // ──────────────────────────────

  const handleApplyTileFilters = useCallback(() => {
    const nextPresetId = draftPresetId
    const nextCustomRange = nextPresetId === 'custom' ? draftCustomTileRange : null

    setAppliedPresetId(nextPresetId)
    setAppliedCustomTileRange(nextCustomRange)
    setAppliedMarketplaces([...draftMarketplaces])
    setAppliedCurrency(draftCurrency)

    dispatch(
      setFilters({
        ...profitFilters,
        marketplaces: [...draftMarketplaces],
        currency: draftCurrency,
      }),
    )

    setTileDatePickerKey((key) => key + 1)

    try {
      localStorage.setItem(PRESET_STORAGE_KEY, nextPresetId)
      if (nextCustomRange) {
        localStorage.setItem(CUSTOM_RANGE_STORAGE_KEY, JSON.stringify(nextCustomRange))
      } else {
        localStorage.removeItem(CUSTOM_RANGE_STORAGE_KEY)
      }
    } catch {
      // ignore storage errors
    }
  }, [draftPresetId, draftCustomTileRange, draftMarketplaces, draftCurrency, dispatch, profitFilters])

  // ──────────────────────────────
  // Reload (tiles)
  // ──────────────────────────────

  const handleReload = cardStream.reload

  // ──────────────────────────────
  // Render
  // ──────────────────────────────

  return (
    <div className="w-full">
      <Container size="full">

        {/* ════════════════════════════════ */}
        {/* CHART TAB                        */}
        {/* ════════════════════════════════ */}

        {activeTab === 'chart' && (
          <ChartTab
            effectiveAccountId={effectiveAccountId}
            appliedMarketplaces={appliedMarketplaces}
            appliedCurrency={appliedCurrency}
            onMarketplacesChange={handleSharedMarketplacesChange}
            onCurrencyChange={handleSharedCurrencyChange}
          />
        )}

        {/* ════════════════════════════════ */}
        {/* TILES TAB                        */}
        {/* ════════════════════════════════ */}

        {activeTab === 'tiles' && (
          <>
            {/* Loading skeleton of the overview banner: hidden along with the banner */}
            {SHOW_OVERVIEW_BANNER && isFetchingActive && (
              <div className="bg-surface-secondary border border-border rounded-xl p-6 mb-6 animate-pulse">
                <div className="h-6 bg-border rounded w-1/3 mb-4" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-center">
                  {[...Array(4)].map((_, index) => (
                    <div key={index} className="h-8 bg-border rounded" />
                  ))}
                </div>
              </div>
            )}

            {/* Overview banner: hidden for now (flip SHOW_OVERVIEW_BANNER to bring it back) */}
            {SHOW_OVERVIEW_BANNER && activeSummaryData?.summary && !isFetchingActive && (
              <ProfitOverviewBanner
                title={`Profit Overview (${currentPreset.label})`}
                totalRevenue={activeSummaryData.summary.totalRevenue}
                totalProfit={activeSummaryData.summary.totalProfit}
                totalOrders={activeSummaryData.summary.totalOrders}
                totalUnits={activeSummaryData.summary.totalUnits}
              />
            )}

            {/* Tiles header */}
            <ProfitDashboardHeader
              isFiltering={false}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              dateRange={tileDateRangeValue}
              datePresets={tileDatePresets}
              keepOpenPresetIds={['custom']}
              onDateRangeChange={handleTileDateRangeChange}
              dateDisplayFormat="MMM d, yyyy"
              datePlaceholder="Select date range"
              marketplaces={draftMarketplaces}
              onMarketplacesChange={handleDraftMarketplacesChange}
              currency={draftCurrency}
              onCurrencyChange={(value) => setDraftCurrency(value as CurrencyCode)}
              currencyOptions={[
                { value: 'CAD', label: 'CAD' },
                { value: 'USD', label: 'USD' },
                { value: 'EUR', label: 'EUR' },
              ]}
              onFilter={handleApplyTileFilters}
              wrap
              searchWidth="w-full lg:w-[55%]"
              datePickerKey={tileDatePickerKey}
            />

            {/* Period cards */}
            <div
              className={SUMMARY_TILE_GRID}
            >
              {periodCardsData.map((period) => {
                if (period.isFetching) {
                  return (
                    <Card
                      key={period.id}
                      className="bg-surface border border-border min-h-[400px] min-w-0 flex flex-col"
                    >
                      <CardContent className="p-4 flex-1">
                        <KpiCardSkeleton />
                      </CardContent>
                    </Card>
                  )
                }

                return (
                  <Card
                    key={period.id}
                    className={`bg-surface border border-border cursor-pointer transition-shadow hover:shadow-md min-h-[400px] min-w-0 flex flex-col ${
                      selectedTileId === period.id ? 'ring-2 ring-primary-600' : ''
                    }`}
                    onClick={() => setSelectedTileId(period.id)}
                  >
                    <CardContent className="p-4 break-words min-w-0 flex-1 flex flex-col">
                      <SummaryTiles
                        setSelectedPeriodForDetails={setSelectedPeriodForDetails}
                        period={period}
                      />
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            {/* Products table: as soon as the selected card has arrived; the other cards may still be streaming */}
            {!periodCardsData.find((period) => period.id === selectedTileId)?.isFetching && (
            <Card className="overflow-visible">
              <CardContent className="p-0">
                <div className="flex items-center justify-between px-3 sm:px-6 pt-4 pb-2 border-b border-border flex-wrap gap-3">
                  <div className="flex items-center gap-4">
                    <h2 className="text-lg font-semibold text-text-primary">
                      {selectedTileConfig?.label || 'Period'}
                    </h2>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setTableView('products')}
                        className={`px-4 py-1.5 text-sm font-medium rounded transition-colors ${
                          tableView === 'products'
                            ? 'bg-primary-600 text-white'
                            : 'text-text-muted hover:text-text-primary hover:bg-surface-secondary'
                        }`}
                      >
                        Products
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                  {tableView === 'products' && (
                    <GroupByMenu
                      value={groupBy}
                      onChange={setGroupBy}
                      splitByMarketplace={splitByMarketplace}
                      onSplitByMarketplaceChange={setSplitByMarketplace}
                    />
                  )}
                  {tableView === 'products' && managersOfSku && (
                    <MultiSelectInput
                      title="PM Manager"
                      options={pmManagerOptions}
                      value={pmManagerIds ?? pmManagerOptions.map((option) => option.id)}
                      onChange={(ids) => setPmManagerIds(ids.length >= pmManagerOptions.length ? null : ids)}
                      minSelected={1}
                      placeholder="PM Manager"
                      className="w-44 min-w-0 [&>button]:gap-1.5 [&>button]:rounded-md [&>button]:bg-surface-secondary/50 [&>button]:px-3 [&>button]:py-1.5 [&>button]:text-xs [&>button]:font-medium [&>button_svg]:h-3.5 [&>button_svg]:w-3.5"
                    />
                  )}
                  <RowActionsMenu
                    label="products table"
                    items={[
                      {
                        key: 'export-excel',
                        label: 'Export Excel',
                        onSelect: () => startProductExport('xlsx', { ...productQueryFilters, managerIds: pmManagerIds ?? undefined }),
                        disabled: !effectiveAccountId || tableView !== 'products' || productExporting,
                        disabledReason: productExporting ? 'An export is being prepared…' : undefined,
                      },
                      {
                        key: 'export-excel-v2',
                        label: 'Export Transaction Data',
                        onSelect: () => startProductOrdersExport('xlsx', productQueryFilters),
                        disabled: !effectiveAccountId || tableView !== 'products' || productOrdersExporting,
                        disabledReason: productOrdersExporting ? 'An export is being prepared…' : undefined,
                      },
                    ]}
                  />

                  <TableSearchInput value={searchTerm} onChange={setSearchTerm} />
                  </div>
                </div>

                <div className="p-3 sm:p-6">
                  {tableView === 'products' ? (
                    <SellerboardProductsTable
                      products={filteredProductData as any}
                      isLoading={productFetching}
                      isFetching={productFetching}
                      searchTerm={debouncedSearchTerm}
                      onSearchChange={setSearchTerm as any}
                      refundReasonsScope={productQueryFilters}
                      fbaStockScope={fbaStockScope}
                      managersOfSku={managersOfSku}
                      currency={appliedCurrency}
                    />
                  ) : (
                    <OrderItemsTable
                      orderItems={orderItemsData}
                      isLoading={orderItemsFetching}
                      searchTerm={debouncedSearchTerm}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
            )}
          </>
        )}

        {/* ════════════════════════════════ */}
        {/* P&L TAB                         */}
        {/* ════════════════════════════════ */}

        {activeTab === 'pnl' && (
          <PLTab
            effectiveAccountId={effectiveAccountId}
            appliedMarketplaces={appliedMarketplaces}
            appliedCurrency={appliedCurrency}
            onMarketplacesChange={handleSharedMarketplacesChange}
            onCurrencyChange={handleSharedCurrencyChange}
          />
        )}

        {/* ════════════════════════════════ */}
        {/* MAP TAB                          */}
        {/* ════════════════════════════════ */}

        {activeTab === 'map' && (
          <MapTab
            effectiveAccountId={effectiveAccountId}
            appliedMarketplaces={appliedMarketplaces}
            appliedCurrency={appliedCurrency}
            onMarketplacesChange={handleSharedMarketplacesChange}
            onCurrencyChange={handleSharedCurrencyChange}
          />
        )}

        {/* ════════════════════════════════ */}
        {/* TRENDS TAB                       */}
        {/* ════════════════════════════════ */}

        {activeTab === 'trends' && (
          <TrendsTab
            effectiveAccountId={effectiveAccountId}
            appliedMarketplaces={appliedMarketplaces}
            appliedCurrency={appliedCurrency}
            onMarketplacesChange={handleSharedMarketplacesChange}
            onCurrencyChange={handleSharedCurrencyChange}
          />
        )}

        {/* ════════════════════════════════ */}
        {/* TILE DETAILS MODAL               */}
        {/* ════════════════════════════════ */}

        {selectedPeriodForDetails && (
          <TileDetailsModal
            isOpen={!!selectedPeriodForDetails}
            onClose={() => setSelectedPeriodForDetails(null)}
            periodLabel={
              periodCardsData.find((p) => p.id === selectedPeriodForDetails)?.label || ''
            }
            dateRange={
              periodCardsData.find((p) => p.id === selectedPeriodForDetails)?.dateRange || ''
            }
            data={getPeriodDetailData(selectedPeriodForDetails)}
            currency={appliedCurrency}
          />
        )}

      </Container>
    </div>
  )
}

export default ProfitDashboardScreen