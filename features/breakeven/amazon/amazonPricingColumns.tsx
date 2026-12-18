'use client'

import React from 'react'
import { formatCurrency } from '@/utils/format'
import { CellInput, Figure } from './PricingCells'
import { SkuDetails } from './SkuDetails'
import { ProfitabilityCalculator } from './ProfitabilityCalculator'
import type { PricingCountry } from '@/services/api/amazonPricing.api'
import type { SessionMode, StorageRateTable } from './amazonPricing.calc'
import { adRatios, type EditableField, type PricingGlobals, type PricingLine } from './useAmazonPricing'

/**
 * The Amazon tab's columns, in the order of the "Price & Profit Analysis" sheet (A to AU), SKU and ASIN stay in view while the rest scrolls behind them; the title, parent and the other descriptive columns open in a modal when the SKU is clicked.
 */

export interface ColumnContext {
  currency: string
  country: PricingCountry
  globals: PricingGlobals
  /** Storage rates, for the profitability calculator's own what-if working. */
  rates: StorageRateTable | undefined
  setEdit: (key: string, field: EditableField, value: number | undefined) => void
  setMode: (key: string, mode: SessionMode | undefined) => void
}

const SESSION_MODES: SessionMode[] = ['Off-Peak', 'On-Peak', 'Weighted Average']
/** Off-Peak reads green, On-Peak red, the weighted average yellow. */
const MODE_TONE: Record<SessionMode, string> = {
  'Off-Peak': 'border-success-300 bg-success-50 text-success-800',
  'On-Peak': 'border-danger-300 bg-danger-50 text-danger-800',
  'Weighted Average': 'border-warning-300 bg-warning-50 text-warning-800',
}

export interface PricingColumn {
  id: string
  /** The sheet's column letter, shown small under the header; none for the added column. */
  letter?: string
  header: string
  width: number
  align?: 'left' | 'center' | 'right'
  /** SKU and ASIN: they stay put while the others scroll sideways. */
  frozen?: boolean
  /** Only shown for the USA marketplace. */
  usOnly?: boolean
  /** Only shown on the Parent calculator tab. */
  parentOnly?: boolean
  /** Hidden on the Parent calculator tab. */
  hideOnParent?: boolean
  /** The user types into this column: it is tinted to stand apart from the worked-out ones. */
  manual?: boolean
  /** The light tint of a manual column (header and cells); each manual column has its own. */
  tint?: { head: string; cell: string }
  cell: (line: PricingLine, context: ColumnContext) => React.ReactNode
}

const DASH = <span className="text-text-subtle">—</span>
const money = (value: number | null, currency: string) => (value === null ? DASH : <Figure>{formatCurrency(value, currency)}</Figure>)
const percent = (value: number | null, digits = 1) => (value === null ? DASH : <Figure>{(value * 100).toFixed(digits)}%</Figure>)
const percentText = (value: number | null) => (value === null ? '—' : `${(value * 100).toFixed(1)}%`)
const text = (value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? DASH : <span>{value}</span>)

/** An editable cell bound to one field of a row. */
function input(field: EditableField, label: string, options: { prefix?: (currency: string) => string; suffix?: string; disabled?: (line: PricingLine) => boolean; title?: (line: PricingLine) => string | undefined } = {}) {
  return (line: PricingLine, { currency, setEdit }: ColumnContext) => (
    <CellInput
      ariaLabel={`${label} of ${line.row.sku}`}
      value={line.values[field]}
      edited={line.edited.has(field)}
      onChange={(value) => setEdit(line.key, field, value)}
      prefix={options.prefix?.(currency)}
      suffix={options.suffix}
      disabled={options.disabled?.(line)}
      title={options.title?.(line)}
    />
  )
}

const symbol = () => '$'


/** A default taken from the listing's data (Amazon, landed cost): shown, not editable. */
const fixed = (field: EditableField) => (line: PricingLine, { currency }: ColumnContext) => money(line.values[field], currency)

/** Profit is green above zero and red below it. */
const profitTone = (value: number | null) => (value === null ? undefined : value >= 0 ? 'good' : 'bad')

/** A small line of context under a cell's main figure. */
const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="text-xs text-text-muted">{children}</span>
const stacked = (main: React.ReactNode, note: React.ReactNode) => (
  <div className="flex flex-col items-center gap-1">
    {main}
    {note}
  </div>
)

export const FROZEN_WIDTHS = [220, 170] as const

export const PRICING_COLUMNS: PricingColumn[] = [
  { id: 'sku', letter: 'A', header: 'Beddora Seller SKU', width: FROZEN_WIDTHS[0], align: 'center', frozen: true, cell: (line) => <SkuDetails line={line} /> },
  { id: 'fulfillment', header: 'FBA / FBM', width: 90, align: 'center', frozen: true, cell: ({ row }) => <span className="font-medium">{row.fulfillment}</span> },
  {
    id: 'asin',
    letter: 'C',
    header: 'ASIN',
    width: FROZEN_WIDTHS[1],
    align: 'center',
    frozen: true,
    cell: (line, { currency, country, rates }) => (
      <div className="flex items-center justify-center gap-1.5">
        <span className="break-all">{line.row.asin || '—'}</span>
        <ProfitabilityCalculator line={line} currency={currency} country={country} rates={rates} />
      </div>
    ),
  },

  {
    id: 'recommended',
    letter: 'AU',
    header: 'Recommended Selling Price',
    width: 140,
    align: 'right',
    cell: ({ result }, { currency }) =>
      result.recommendedPrice === null ? (
        DASH
      ) : typeof result.recommendedPrice === 'number' ? (
        <Figure bold>{formatCurrency(result.recommendedPrice, currency)}</Figure>
      ) : (
        <Figure tone="muted">{result.recommendedPrice.reason}</Figure>
      ),
  },
  {
    id: 'session',
    letter: 'S',
    header: 'Season / Mode',
    width: 190,
    align: 'center',
    // starts at the applied filter's mode; a row's own pick is tinted, and picking the filter's mode again clears it
    cell: (line, { setMode }) => (
      <select
        aria-label={`Season / Mode of ${line.row.sku}`}
        value={line.sessionMode}
        onChange={(event) => setMode(line.key, event.target.value as SessionMode)}
        className={`w-full rounded border text-center px-1.5 py-1 text-xs outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 ${MODE_TONE[line.sessionMode]}`}
      >
        {SESSION_MODES.map((mode) => (
          <option key={mode} value={mode}>
            {mode}
          </option>
        ))}
      </select>
    ),
  },
  { id: 'days', letter: 'U', header: 'Days in Stock', width: 100, align: 'right', cell: input('daysInStock', 'Days in stock') },
  {
    id: 'sellingPrice',
    letter: 'W',
    header: 'Beddora Selling Price',
    width: 130,
    align: 'right',
    // the price to try is editable; what the listing really sells at on Amazon stays visible below it
    cell: (line, context) => stacked(input('sellingPrice', 'Selling price', { prefix: symbol })(line, context), <Note>Amazon: {line.row.currentPrice === null ? '—' : formatCurrency(line.row.currentPrice, context.currency)}</Note>),
  },
  { id: 'landed', letter: 'X', header: 'Current Landed Cost', width: 130, align: 'right', cell: fixed('landedCost') },
  { id: 'overhead', letter: 'Y', header: 'Operational Overhead %', width: 120, align: 'right', cell: (line, context) =>
      stacked(
        input('overheadPct', 'Overhead', { suffix: '%' })(line, context),
        <Note>{line.values.sellingPrice && line.values.overheadPct !== null ? formatCurrency((line.values.sellingPrice * line.values.overheadPct) / 100, context.currency) : '—'}</Note>,
      ),
  },
  {
    id: 'commission',
    letter: 'AA',
    header: 'Amazon Commission',
    width: 120,
    align: 'right',
    cell: ({ result, values }, { currency }) => (
      <div className="flex flex-col items-end">
        {money(result.commission, currency)}
        {values.commissionPct !== null && <span className="text-[11px] text-text-muted">{values.commissionPct}%</span>}
      </div>
    ),
  },
  { id: 'fbaFee', letter: 'AB', header: 'Amazon FBA Fees', width: 120, align: 'right', cell: fixed('fbaFee') },
  {
    id: 'inboundPlacement',
    header: 'Inbound Placement Fee',
    width: 130,
    align: 'right',
    usOnly: true,
    cell: input('inboundPlacementFee', 'Inbound placement fee', {
      prefix: symbol,
      disabled: ({ row }) => row.fulfillment !== 'FBA',
      title: ({ row }) => (row.fulfillment !== 'FBA' ? 'Only FBA inbound shipments pay this' : 'Per unit, charged by Amazon when inventory is sent to FBA'),
    }),
  },
  { id: 'storageUnit', letter: 'AC', header: 'Storage Cost per Unit Sold', width: 130, align: 'right', cell: ({ result }, { currency }) => money(result.storagePerUnitSold, currency) },
  { id: 'marketingPct', letter: 'AD', header: 'Marketing Cost %', width: 110, align: 'right', // starts at the share of the SKU's sales the ads console spent last full month; editing it re-prices Marketing Cost
    cell: (line, context) =>
      stacked(
        input('marketingPct', 'Marketing', { suffix: '%' })(line, context),
        <>
          <Note>ACOS {percentText(adRatios(line).acos)}</Note>
          <Note>TACOS {percentText(adRatios(line).tacos)}</Note>
        </>,
      ),
  },
  {
    id: 'marketing',
    letter: 'AE',
    header: 'Marketing Cost',
    width: 110,
    align: 'right',
    // typing an amount sets the Marketing Cost % it stands for on the selling price
    cell: (line, { currency, setEdit }) => {
      const { acos, tacos } = adRatios(line)
      const price = line.values.sellingPrice ?? 0
      const perUnit = (ratio: number | null) => (ratio === null || !price ? '—' : formatCurrency(ratio * price, currency))
      return stacked(
      <CellInput
        ariaLabel={`Marketing cost of ${line.row.sku}`}
        value={line.result.marketingCost}
        edited={line.edited.has('marketingPct')}
        prefix={symbol()}
        disabled={!line.values.sellingPrice}
        title={line.values.sellingPrice ? undefined : 'Needs a selling price'}
        onChange={(value) => line.values.sellingPrice && setEdit(line.key, 'marketingPct', value === undefined ? undefined : Math.round((value / line.values.sellingPrice) * 1_000_000) / 10_000)}
      />,
      <>
        <Note>ACOS/unit {perUnit(acos)}</Note>
        <Note>TACOS/unit {perUnit(tacos)}</Note>
      </>,
      )
    },
  },
  { id: 'totalFee', letter: 'AF', header: 'Total Amazon Fee', width: 120, align: 'right', cell: ({ result }, { currency }) => money(result.totalAmazonFee, currency) },
  { id: 'totalCost', letter: 'AG', header: 'Total Cost', width: 110, align: 'right', cell: ({ result }, { currency }) => money(result.totalCost, currency) },
  {
    id: 'netProfit',
    letter: 'AH',
    header: 'Net Profit',
    width: 110,
    align: 'right',
    cell: ({ result }, { currency }) => (result.netProfit === null ? DASH : <Figure tone={profitTone(result.netProfit)} bold>{formatCurrency(result.netProfit, currency)}</Figure>),
  },
  { id: 'netMargin', letter: 'AI', header: 'Net Margin %', width: 100, align: 'right', cell: ({ result }) => (result.netMargin === null ? DASH : <Figure tone={profitTone(result.netMargin)}>{(result.netMargin * 100).toFixed(1)}%</Figure>) },
  { id: 'breakEven', letter: 'AJ', header: 'Break-even Price', width: 120, align: 'right', cell: ({ result }, { currency }) => money(result.breakEvenPrice, currency) },
  { id: 'promo', letter: 'AK', header: 'Promo Discount %', width: 110, align: 'right', cell: input('promoPct', 'Promo discount', { suffix: '%' }) },
  { id: 'promoImpact', letter: 'AL', header: 'Net Promo Impact', width: 120, align: 'right', cell: ({ result }, { currency }) => money(result.promoImpact, currency) },
  { id: 'returnRate', letter: 'AM', header: 'Est. Return Rate %', width: 110, align: 'right', cell: input('returnPct', 'Return rate', { suffix: '%' }) },
  { id: 'returnCost', letter: 'AN', header: 'Est. Return Cost', width: 110, align: 'right', cell: ({ result }, { currency }) => money(result.returnCost, currency) },
  {
    id: 'shipping',
    letter: 'AO',
    header: 'Est. Shipping Cost',
    width: 130,
    align: 'right',
    cell: input('shippingCost', 'Shipping cost', { prefix: symbol, disabled: ({ row }) => row.fulfillment === 'FBA', title: ({ row }) => (row.fulfillment === 'FBA' ? 'FBA shipping is inside the FBA fee; only FBM has its own' : 'Per unit; comes off the Realized Net Profit') }),
  },
  { id: 'realizedMargin', letter: 'AQ', header: 'Realized Net Margin %', width: 120, align: 'right', cell: ({ result }) => percent(result.realizedNetMargin, 2) },
  { id: 'realizedProfit', letter: 'AP', header: 'Realized Net Profit', width: 120, align: 'right', cell: ({ result }, { currency }) => (result.realizedNetProfit === null ? DASH : <Figure tone={profitTone(result.realizedNetProfit)} bold>{formatCurrency(result.realizedNetProfit, currency)}</Figure>) },
  { id: 'adjustedBreakEven', letter: 'AR', header: 'Adjusted Break-even Price', width: 130, align: 'right', cell: ({ result }, { currency }) => money(result.adjustedBreakEvenPrice, currency) },
  {
    id: 'netTakeHome',
    hideOnParent: true,
    letter: 'AS',
    header: 'Net Take Home',
    width: 120,
    align: 'right',
    cell: input('netTakeHome', 'Net take home', { prefix: symbol, title: () => 'Set a profit per unit to price for it; this replaces the target margin' }),
  },
  {
    id: 'target',
    hideOnParent: true,
    letter: 'AT',
    header: 'Target Net Margin %',
    width: 120,
    align: 'right',
    // one drives the recommended price at a time: a net take home set here wins over the margin
    cell: input('targetPct', 'Target margin', { suffix: '%', disabled: ({ values }) => values.netTakeHome !== null, title: ({ values }) => (values.netTakeHome !== null ? 'Net take home is set; clear it to use a target margin' : undefined) }),
  },
  { id: 'qty', header: 'Qty', width: 90, align: 'right', parentOnly: true, cell: input('qty', 'Quantity') },
  {
    id: 'totalNetProfit',
    header: 'Total Net Profit ($)',
    width: 120,
    align: 'right',
    parentOnly: true,
    cell: ({ result, values }, { currency }) => (result.realizedNetProfit === null ? DASH : <Figure tone={profitTone(result.realizedNetProfit)} bold>{formatCurrency(result.realizedNetProfit * (values.qty ?? 1), currency)}</Figure>),
  },
  {
    id: 'actualMarketing',
    header: 'Actual Marketing ($)',
    width: 130,
    align: 'right',
    parentOnly: true,
    // starts at the SKU's real ad spend; a typed amount replaces it and the next column follows at once
    cell: input('actualMarketing', 'Actual marketing', { prefix: symbol, title: ({ row }) => (row.ads ? `Ads console spend, ${row.ads.month}` : 'No ads spend on record; type an amount to test') }),
  },
  {
    id: 'profitAfterMarketing',
    header: 'Profit After Actual Marketing ($)',
    width: 150,
    align: 'right',
    parentOnly: true,
    // profit before any marketing, on the quantity, less the actual marketing amount
    cell: ({ result, values }, { currency }) => {
      if (result.realizedNetProfit === null) return DASH
      const profit = (result.realizedNetProfit + (result.marketingCost ?? 0)) * (values.qty ?? 1) - (values.actualMarketing ?? 0)
      return <Figure tone={profitTone(profit)} bold>{formatCurrency(profit, currency)}</Figure>
    },
  },
]

/** Narrowest a data column gets, so its header reads in full (a long header wraps onto a second line). */
const MIN_COLUMN_WIDTH = 140

/** A marketplace's columns (the inbound placement fee is USA only), each data column wide enough for its header. */
const MANUAL_IDS = new Set(['session', 'days', 'sellingPrice', 'overhead', 'inboundPlacement', 'marketingPct', 'marketing', 'qty', 'actualMarketing', 'promo', 'returnRate', 'shipping', 'netTakeHome', 'target'])

// full class names so Tailwind finds them
const TINTS = [
  { head: 'bg-sky-100', cell: 'bg-sky-50' },
  { head: 'bg-emerald-100', cell: 'bg-emerald-50' },
  { head: 'bg-amber-100', cell: 'bg-amber-50' },
  { head: 'bg-violet-100', cell: 'bg-violet-50' },
  { head: 'bg-rose-100', cell: 'bg-rose-50' },
  { head: 'bg-teal-100', cell: 'bg-teal-50' },
  { head: 'bg-orange-100', cell: 'bg-orange-50' },
  { head: 'bg-indigo-100', cell: 'bg-indigo-50' },
]

export const columnsFor = (country: PricingCountry, parentTab = false): PricingColumn[] => {
  let manual = 0
  return PRICING_COLUMNS.filter((column) => (!column.usOnly || country === 'US') && (!column.parentOnly || parentTab) && (!column.hideOnParent || !parentTab)).map((column) => {
    const isManual = MANUAL_IDS.has(column.id)
    return { ...column, manual: isManual, tint: isManual ? TINTS[manual++ % TINTS.length] : undefined, width: column.frozen ? column.width : Math.max(column.width, MIN_COLUMN_WIDTH) }
  })
}
