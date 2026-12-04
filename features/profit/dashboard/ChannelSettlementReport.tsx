'use client'

import React, { useCallback, useMemo, useState } from 'react'

import { Container } from '@/components/layout'
import { Card, CardContent } from '@/design-system/cards'
import { KpiCardSkeleton } from '@/design-system/loaders'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'

import { useGetChannelSettlementProductsQuery, type ChannelSettlementProduct } from '@/services/api/profit.api'
import { formatCurrency, formatNumber, formatPercentage } from '@/utils/format'
import {
  formatDateRangePST,
  getRollingDateRangePST,
  nowInPST,
  tilePresets,
} from '@/utils/profitDashboard.util'

import type { ChannelSettlementConfig } from './settlementChannels'
import { useSettlementTileStream } from './useSettlementTileStream'
import SummaryTiles, { SUMMARY_TILE_GRID } from './SummaryTiles'
import { DetailRow, MetricRow, TileDetailsModal } from './components/TileDetailsModal'

/**
 * Settlement Report of a non-Amazon channel (Walmart US): the Amazon screen's cards and products table, filled from the
 * channel's own settled transactions, so the figures can be reconciled against the channel's settlement report.
 */

const money = (currency: string) => (value: number) => formatCurrency(value, currency)

interface Reconciliation {
  reported: Array<{ label: string; amount: number }>
  reportedPayout: number | null
  computedPayout: number
  difference: number | null
  note: string
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">{children}</div>
)

/** The breakdown: every settled line in Walmart's own wording, then the check against Walmart's stated payout. */
const Breakdown: React.FC<{ tile: any; currency: string }> = ({ tile, currency }) => {
  const format = money(currency)
  const buckets = (tile._apiPeriod?.buckets ?? {}) as Record<string, { nativeGroup: string; amount: number; lines: Array<{ label: string; amount: number }> } | null>
  const reconciliation = tile._apiPeriod?.reconciliation as Reconciliation | undefined
  const order = ['sales', 'promo', 'ads', 'refund', 'fees', 'fulfillment', 'other', 'tax', 'cogs']

  return (
    <div>
      <MetricRow label="Orders / Units" value={`${formatNumber(tile.salesCount, 0)} / ${formatNumber(tile.ordersUnitCount, 0)}`} />
      <MetricRow label="Refunded orders" value={formatNumber(tile.totalRefundsCount, 0)} />

      {order.map((id) => {
        const bucket = buckets[id]
        if (!bucket) return null
        return (
          <div key={id}>
            <SectionTitle>{bucket.nativeGroup}</SectionTitle>
            {bucket.lines.length === 0 && <DetailRow label="Nothing settled" value={0} formatValue={format} />}
            {bucket.lines.map((line) => (
              <DetailRow key={line.label} label={line.label} value={line.amount} formatValue={format} indent />
            ))}
            <DetailRow label={<span className="font-semibold">Total {bucket.nativeGroup}</span>} value={bucket.amount} formatValue={format} />
          </div>
        )
      })}

      <SectionTitle>Result</SectionTitle>
      <DetailRow label={<span className="font-semibold">Net profit</span>} value={tile.netProfit} formatValue={format} />
      <MetricRow label="Margin" value={formatPercentage(tile.margin)} />
      <MetricRow label="TACOS" value={formatPercentage(tile.tacos ?? 0)} />
      <MetricRow label="ROI" value={formatPercentage(tile.roi)} />

      <SectionTitle>Reconciliation with Walmart&apos;s report</SectionTitle>
      <DetailRow label="Payout on this screen (all settled lines, tax included)" value={tile.estimatedPayout} formatValue={format} />
      {reconciliation?.reported.map((line) => (
        <DetailRow key={line.label} label={`Walmart: ${line.label}`} value={line.amount} formatValue={format} indent />
      ))}
      {reconciliation && reconciliation.reportedPayout !== null ? (
        <DetailRow
          label={<span className="font-semibold">{reconciliation.difference === 0 ? 'Matches Walmart\'s payout' : 'Difference from Walmart\'s payout'}</span>}
          value={reconciliation.difference ?? 0}
          formatValue={format}
        />
      ) : (
        <div className="py-2 text-sm italic text-text-muted">Walmart&apos;s report states no payout for this range yet.</div>
      )}
      {reconciliation && <p className="pt-2 text-xs text-text-muted">{reconciliation.note}</p>}
    </div>
  )
}

const COLUMNS: Array<{ key: keyof ChannelSettlementProduct; label: string; money?: boolean; align?: 'right' }> = [
  { key: 'orders', label: 'Orders', align: 'right' },
  { key: 'units', label: 'Units', align: 'right' },
  { key: 'refunds', label: 'Refunds', align: 'right' },
  { key: 'sales', label: 'Sales', money: true, align: 'right' },
  { key: 'promo', label: 'Promo', money: true, align: 'right' },
  { key: 'refundAmount', label: 'Refund amount', money: true, align: 'right' },
  { key: 'fees', label: 'Walmart & WFS fees', money: true, align: 'right' },
  { key: 'ads', label: 'Ads', money: true, align: 'right' },
  { key: 'cogs', label: 'Cost of goods', money: true, align: 'right' },
  { key: 'netProfit', label: 'Net profit', money: true, align: 'right' },
]

const ProductsTable: React.FC<{ rows: ChannelSettlementProduct[]; isLoading: boolean; currency: string }> = ({ rows, isLoading, currency }) => {
  const [search, setSearch] = useState('')
  const format = money(currency)
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? rows.filter((row) => `${row.sku} ${row.title} ${row.itemId}`.toLowerCase().includes(term)) : rows
  }, [rows, search])

  return (
    <div>
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by SKU, item id, title..."
        className="mb-3 w-full max-w-md rounded border border-border bg-surface px-3 py-2 text-sm"
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase text-text-muted">
              <th className="px-3 py-2 text-left">Product</th>
              {COLUMNS.map((column) => (
                <th key={column.key} className="px-3 py-2 text-right whitespace-nowrap">{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={COLUMNS.length + 1} className="px-3 py-6 text-center text-text-muted">Loading…</td></tr>
            )}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={COLUMNS.length + 1} className="px-3 py-6 text-center text-text-muted">No settled transactions in this period.</td></tr>
            )}
            {filtered.map((row) => (
              <tr key={`${row.sku}:${row.title}`} className={`border-b border-border ${row.accountLevel ? 'bg-surface-secondary italic' : ''}`}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-3">
                    {row.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.imageUrl} alt="" className="h-9 w-9 rounded object-cover" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs text-text-muted">{row.sku}{row.itemId ? ` · ${row.itemId}` : ''}</div>
                      <div className="max-w-[360px] truncate text-text-primary" title={row.title}>{row.title}</div>
                    </div>
                  </div>
                </td>
                {COLUMNS.map((column) => {
                  const value = row[column.key] as number | null
                  const negative = column.money && value !== null && value < 0
                  return (
                    <td key={column.key} className={`px-3 py-2 text-right whitespace-nowrap ${negative ? 'text-danger-600' : ''}`}>
                      {value === null ? '—' : column.money ? format(value) : formatNumber(value, 0)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export const ChannelSettlementReport: React.FC<{ config: ChannelSettlementConfig }> = ({ config }) => {
  const [currency, setCurrency] = useState(config.currencies[0])
  const format = money(currency)
  // UTC statement dates match TikTok's Statements page; Pacific days match the other tiles
  const [dayBasis, setDayBasis] = useState<'utc' | 'local'>('utc')

  const [draftPresetId, setDraftPresetId] = useState<string>(tilePresets[2].id)
  const [draftCustomRange, setDraftCustomRange] = useState<{ startDate: string; endDate: string } | null>(null)
  const [appliedPresetId, setAppliedPresetId] = useState<string>(tilePresets[2].id)
  const [appliedCustomRange, setAppliedCustomRange] = useState<{ startDate: string; endDate: string } | null>(null)
  const [selectedTileId, setSelectedTileId] = useState<string>('yesterday')
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pickerKey, setPickerKey] = useState(0)

  const isCustom = appliedPresetId === 'custom'
  const preset = useMemo(() => {
    if (isCustom) {
      const range = appliedCustomRange || getRollingDateRangePST(7)
      return {
        id: 'custom',
        label: 'Custom range',
        tiles: [{ id: 'custom-range', label: formatDateRangePST(range.startDate, range.endDate), apiPeriod: 'CUSTOM', getDateRange: () => range }],
      }
    }
    return tilePresets.find((item) => item.id === appliedPresetId) || tilePresets[0]
  }, [isCustom, appliedCustomRange, appliedPresetId])

  const stream = useSettlementTileStream(
    isCustom && !appliedCustomRange
      ? null
      : {
          marketplaces: [],
          channel: config.channel,
          currency,
          ...(config.dayBasisChoice ? { dayBasis } : {}),
          ...(isCustom
            ? { startDate: appliedCustomRange?.startDate, endDate: appliedCustomRange?.endDate }
            : { periods: Array.from(new Set(preset.tiles.map((tile) => tile.apiPeriod as string))) }),
        },
  )

  const cards = useMemo(() => {
    const now = nowInPST()
    return preset.tiles.map((tile) => {
      const data = stream.tiles.get(tile.apiPeriod as string)
      const range = tile.getDateRange(now)
      return {
        ...(data ?? {}),
        id: tile.id,
        label: tile.label,
        dateRange: formatDateRangePST(range.startDate, range.endDate),
        range,
        loaded: !!data,
        _apiPeriod: data,
        isFetching: stream.isFetching && !data,
      } as any
    })
  }, [preset, stream.tiles, stream.isFetching])

  const selected = cards.find((card) => card.id === selectedTileId) ?? cards[0]
  const { data: products = [], isFetching: productsFetching } = useGetChannelSettlementProductsQuery(
    { channel: config.channel, currency, ...(config.dayBasisChoice ? { dayBasis } : {}), startDate: selected.range.startDate, endDate: selected.range.endDate },
    { skip: !selected?.range?.startDate },
  )

  const presets = useMemo(
    () => [
      ...tilePresets.map((item) => ({
        id: item.id,
        label: item.label,
        getRange: () => {
          const now = nowInPST()
          const ranges = item.tiles.map((tile) => tile.getDateRange(now))
          return { startDate: ranges.map((r) => r.startDate).sort()[0], endDate: ranges.map((r) => r.endDate).sort().slice(-1)[0] }
        },
      })),
      {
        id: 'custom',
        label: 'Custom range',
        getRange: () => {
          const range = draftCustomRange || getRollingDateRangePST(7)
          return { startDate: range.startDate, endDate: range.endDate }
        },
      },
    ],
    [draftCustomRange],
  )

  const dateRangeValue = useMemo<DateRangeValue>(() => {
    if (draftPresetId === 'custom') {
      const range = draftCustomRange || getRollingDateRangePST(7)
      return { startDate: range.startDate, endDate: range.endDate, presetId: 'custom', periodicity: 'day' }
    }
    const range = presets.find((item) => item.id === draftPresetId)?.getRange()
    return { startDate: range?.startDate ?? null, endDate: range?.endDate ?? null, presetId: draftPresetId, periodicity: 'day' }
  }, [draftPresetId, draftCustomRange, presets])

  const onRangeChange = useCallback((range: DateRangeValue) => {
    if (range.presetId && range.presetId !== 'custom') {
      setDraftPresetId(range.presetId)
      setDraftCustomRange(null)
    } else if (range.startDate && range.endDate) {
      setDraftCustomRange({ startDate: range.startDate, endDate: range.endDate })
      setDraftPresetId('custom')
    }
  }, [])

  const apply = useCallback(() => {
    setAppliedPresetId(draftPresetId)
    setAppliedCustomRange(draftPresetId === 'custom' ? draftCustomRange : null)
    const next = draftPresetId === 'custom' ? [{ id: 'custom-range' }] : (tilePresets.find((item) => item.id === draftPresetId) ?? tilePresets[0]).tiles
    setSelectedTileId((current) => (next.some((tile) => tile.id === current) ? current : next[0].id))
    setPickerKey((key) => key + 1)
  }, [draftPresetId, draftCustomRange])

  const details = detailsId ? cards.find((card) => card.id === detailsId) : null

  return (
    <div className="w-full">
      <Container size="full">
        <div className="mb-6 border-b border-border bg-surface-secondary px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <DateRangePicker
              key={pickerKey}
              value={dateRangeValue}
              presets={presets}
              keepOpenPresetIds={['custom']}
              onChange={onRangeChange}
              displayFormat="MMM d, yyyy"
              placeholder="Select date range"
            />
            <button onClick={apply} className="rounded bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700">
              Apply Filters
            </button>
            {config.dayBasisChoice && (
              <div className="inline-flex overflow-hidden rounded border border-border text-sm" role="group" aria-label="Day basis">
                {(['utc', 'local'] as const).map((basis) => (
                  <button
                    key={basis}
                    onClick={() => setDayBasis(basis)}
                    className={`px-3 py-2 ${dayBasis === basis ? 'bg-primary-600 text-white' : 'bg-surface text-text-muted hover:text-text-primary'}`}
                    title={basis === 'utc' ? 'Statement dates as TikTok shows them (00:00 UTC)' : 'Pacific days, like the other cards'}
                  >
                    {basis === 'utc' ? 'UTC days' : 'Pacific days'}
                  </button>
                ))}
              </div>
            )}
            {config.currencies.length > 1 ? (
              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="rounded border border-border bg-surface px-3 py-2 text-sm"
                aria-label="Currency"
              >
                {config.currencies.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            ) : (
              <span className="rounded bg-surface px-3 py-2 text-sm text-text-muted">{config.name} · {currency}</span>
            )}
          </div>
          <p className="mt-2 text-xs text-text-muted">{config.note}</p>
          {stream.error && <p className="mt-2 text-sm text-danger-600">{stream.error}</p>}
        </div>

        <div className={SUMMARY_TILE_GRID}>
          {cards.map((card) =>
            card.isFetching || !card.loaded ? (
              <Card key={card.id} className="flex min-h-[400px] min-w-0 flex-col border border-border bg-surface">
                <CardContent className="flex-1 p-4"><KpiCardSkeleton /></CardContent>
              </Card>
            ) : (
              <Card
                key={card.id}
                className={`flex min-h-[400px] min-w-0 cursor-pointer flex-col border border-border bg-surface transition-shadow hover:shadow-md ${selected?.id === card.id ? 'ring-2 ring-primary-600' : ''}`}
                onClick={() => setSelectedTileId(card.id)}
              >
                <CardContent className="flex min-w-0 flex-1 flex-col break-words p-4">
                  <SummaryTiles
                    period={card}
                    setSelectedPeriodForDetails={setDetailsId}
                    salesChange={null}
                    formatAmount={format}
                    secondaryMetric={{ label: 'Est. payout', value: format(card.estimatedPayout) }}
                    showTooltips={false}
                  />
                </CardContent>
              </Card>
            ),
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="flex items-center gap-4 border-b border-border px-6 pb-2 pt-4">
              <h2 className="text-lg font-semibold text-text-primary">{selected?.label}</h2>
              <span className="rounded bg-primary-600 px-4 py-1.5 text-sm font-medium text-white">Products</span>
            </div>
            <div className="p-6">
              <ProductsTable rows={products} isLoading={productsFetching} currency={currency} />
            </div>
          </CardContent>
        </Card>

        {details && (
          <TileDetailsModal
            isOpen
            onClose={() => setDetailsId(null)}
            periodLabel={details.label}
            dateRange={details.dateRange}
            data={details}
            currency={currency}
            renderBody={(data: any) => <Breakdown tile={data} currency={currency} />}
          />
        )}
      </Container>
    </div>
  )
}

export default ChannelSettlementReport
