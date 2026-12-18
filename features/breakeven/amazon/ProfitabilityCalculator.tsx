'use client'

import React, { useState } from 'react'
import { Calculator } from 'lucide-react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { PricingCountry } from '@/services/api/amazonPricing.api'
import { calculatePricing, type StorageRateTable } from './amazonPricing.calc'
import { CellInput } from './PricingCells'
import { adRatios, pricingInputsOf, type PricingLine } from './useAmazonPricing'

/**
 * A revenue-calculator style breakdown of one listing, opened from the icon beside its ASIN: what a unit sells for and
 * where the money goes, so profit per unit, margin and return on cost read at a glance. It starts from the row as the
 * table has it; the selling price and the fee figures can be tried here and every figure below follows, without
 * changing the table.
 */

export const ProfitabilityCalculator: React.FC<{ line: PricingLine; currency: string; country: PricingCountry; rates: StorageRateTable | undefined }> = ({ line, currency, country, rates }) => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Profitability calculator"
        aria-label={`Profitability calculator for ${line.row.asin ?? line.row.sku}`}
        className="shrink-0 rounded p-1 text-primary-600 hover:bg-secondary-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <Calculator className="h-4 w-4" />
      </button>
      {open && rates && <CalculatorModal line={line} currency={currency} country={country} rates={rates} onClose={() => setOpen(false)} />}
    </>
  )
}

/** The figures the calculator lets the user try; anything not typed follows the row. Percentages are whole numbers. */
type Tryout = Partial<Record<'sellingPrice' | 'commissionPct' | 'fbaFee' | 'shippingCost' | 'marketingPct' | 'returnPct' | 'overheadPct' | 'storage' | 'landedCost', number>>

const CalculatorModal: React.FC<{ line: PricingLine; currency: string; country: PricingCountry; rates: StorageRateTable; onClose: () => void }> = ({ line, currency, country, rates, onClose }) => {
  const { row } = line
  const [tryout, setTryout] = useState<Tryout>({})
  const [units, setUnits] = useState<number | undefined>(undefined)
  /** Total marketing spend for these units; once set it replaces the per-unit marketing % in the working. */
  const [marketingTotal, setMarketingTotal] = useState<number | undefined>(undefined)
  const set = (field: keyof Tryout) => (value: number | undefined) => setTryout((current) => ({ ...current, [field]: value }))

  // The what-if is worked on this window's own copy of the row: nothing typed here reaches the table
  const { storage, ...typed } = tryout
  const values = { ...line.values, ...typed, ...(marketingTotal !== undefined && { marketingPct: 0 }) }
  const result = calculatePricing({ ...pricingInputsOf(row, values, line.sessionMode, country), storagePerUnitSoldOverride: storage }, rates)

  const price = values.sellingPrice ?? 0
  const { acos, tacos } = adRatios(line)
  const percentText = (ratio: number | null) => (ratio === null ? '—' : `${(ratio * 100).toFixed(1)}%`)
  const promo = (values.promoPct ?? 0) / 100
  const fba = row.fulfillment === 'FBA'
  const money = (value: number | null | undefined) => (value === null || value === undefined ? '—' : formatCurrency(value, currency))
  const control = (field: keyof Tryout, value: number | null, label: string, unit: { prefix?: string; suffix?: string }) => (
    <CellInput ariaLabel={label} value={value} edited={tryout[field] !== undefined} onChange={set(field)} {...unit} />
  )

  const items: Array<{ label: string; value: number | null | undefined; note?: string; control?: React.ReactNode; amount?: React.ReactNode; display?: string }> = [
    { label: 'Referral (commission) fee', value: result.commission, control: control('commissionPct', values.commissionPct, 'Referral commission percent', { suffix: '%' }) },
    fba
      ? { label: 'FBA fulfilment fee', value: values.fbaFee, control: control('fbaFee', values.fbaFee, 'FBA fulfilment fee', { prefix: '$' }) }
      : { label: 'Shipping (FBM)', value: values.shippingCost, control: control('shippingCost', values.shippingCost, 'Shipping cost', { prefix: '$' }) },
    ...(country === 'US' && fba ? [{ label: 'Inbound placement fee', value: values.inboundPlacementFee ?? 0 }] : []),
    {
      label: 'Storage per unit sold',
      value: result.storagePerUnitSold,
      note: fba ? `${values.daysInStock ?? 0} days` : undefined,
      control: control('storage', result.storagePerUnitSold, 'Storage fee per unit sold', { prefix: '$' }),
    },
    {
      label: 'Marketing',
      value: result.marketingCost,
      note: marketingTotal !== undefined ? 'Total marketing below is used' : undefined,
      control: marketingTotal !== undefined ? undefined : control('marketingPct', values.marketingPct, 'Marketing percent', { suffix: '%' }),
      // typing an amount sets the percent of the selling price it stands for
      amount: marketingTotal !== undefined || !price ? undefined : (
        <CellInput
          ariaLabel="Marketing amount"
          prefix="$"
          value={result.marketingCost}
          edited={tryout.marketingPct !== undefined}
          onChange={(amount) => set('marketingPct')(amount === undefined ? undefined : Math.round((amount / price) * 1_000_000) / 10_000)}
        />
      ),
    },
    { label: 'ACOS %', value: null, note: 'Not editable', display: percentText(acos) },
    { label: 'TACOS %', value: null, note: 'Not editable', display: percentText(tacos) },
    { label: 'Operational overhead', value: price * ((values.overheadPct ?? 0) / 100), control: control('overheadPct', values.overheadPct, 'Operational overhead percent', { suffix: '%' }) },
    { label: 'Estimated returns', value: result.returnCost, control: control('returnPct', values.returnPct, 'Estimated return percent', { suffix: '%' }) },
    { label: 'Landed cost', value: values.landedCost, control: control('landedCost', values.landedCost, 'Landed cost', { prefix: '$' }) },
  ]

  const profit = result.realizedNetProfit
  // Per-unit profit times the units, less the total marketing spend when one is entered
  const actual = profit === null ? null : profit * (units ?? 1) - (marketingTotal ?? 0)
  const roi = profit !== null && values.landedCost ? profit / values.landedCost : null
  const tone = profit === null ? '' : profit >= 0 ? 'text-success-600' : 'text-danger-600'

  return (
    <Modal isOpen onClose={onClose} title="Profitability calculator" size="md">
      <div className="text-sm font-semibold leading-snug text-text-primary">{row.title}</div>
      <div className="mt-0.5 text-xs text-text-muted">
        {row.sku} · {row.asin ?? 'no ASIN'} · {row.fulfillment} · {country}
      </div>

      <div className="mt-4 divide-y divide-border rounded-lg border border-border text-sm">
        <Row label="Current selling price" value={money(row.currentPrice)} note="Not editable" />
        <Row label="Selling price" value={money(price)} bold control={control('sellingPrice', values.sellingPrice, 'Selling price', { prefix: '$' })} />
        {promo > 0 && <Row label="After promo discount" value={money(price * (1 - promo))} note={`${values.promoPct}% off`} />}
        {items.map((item) => (
          <Row key={item.label} label={item.label} value={item.amount ?? item.display ?? (item.value === null || item.value === undefined ? '—' : `− ${money(item.value)}`)} note={item.note} control={item.control} />
        ))}
        <Row label="Net profit per unit" value={money(profit)} bold className={cn('bg-surface-secondary', tone)} />
      </div>
      {Object.keys(tryout).length > 0 && (
        <button type="button" onClick={() => setTryout({})} className="mt-2 text-xs font-medium text-primary-600 hover:underline">
          Reset to the table&apos;s figures
        </button>
      )}

      <div className="mt-4 divide-y divide-border rounded-lg border border-border text-sm">
        <Row label="Units" value={<CellInput ariaLabel="Units" value={units ?? 1} edited={units !== undefined} onChange={setUnits} />} />
        <Row label="Marketing (total)" value={<CellInput ariaLabel="Total marketing" prefix="$" value={marketingTotal ?? null} edited={marketingTotal !== undefined} onChange={setMarketingTotal} />} />
        <Row label={`Actual net profit (${currency})`} value={money(actual)} bold className={tone} />
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
        <Stat label="Net margin" value={result.realizedNetMargin === null ? '—' : `${(result.realizedNetMargin * 100).toFixed(1)}%`} tone={tone} />
        <Stat label="ROI on landed cost" value={roi === null ? '—' : `${(roi * 100).toFixed(1)}%`} tone={tone} />
        <Stat label="Break-even price" value={money(result.adjustedBreakEvenPrice ?? result.breakEvenPrice)} />
      </dl>
      {!values.landedCost && <p className="mt-3 text-xs text-text-muted">No landed cost for this listing yet, so profit cannot be worked out.</p>}

      <div className="mt-6 flex justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

const Row: React.FC<{ label: string; value: React.ReactNode; note?: string; bold?: boolean; className?: string; control?: React.ReactNode }> = ({ label, value, note, bold, className, control }) => (
  <div className={cn('flex items-center justify-between gap-3 px-3 py-2', className)}>
    <span className={cn('text-text-primary', bold && 'font-semibold')}>
      {label}
      {note && <span className="ml-2 text-xs text-text-muted">{note}</span>}
    </span>
    <span className="flex items-center gap-2">
      {control && <span className="w-24">{control}</span>}
      <span className={cn('min-w-[7rem] text-right tabular-nums', bold && 'font-semibold')}>{value}</span>
    </span>
  </div>
)

const Stat: React.FC<{ label: string; value: string; tone?: string }> = ({ label, value, tone }) => (
  <div className="rounded-lg border border-border px-2 py-2">
    <dt className="text-xs text-text-muted">{label}</dt>
    <dd className={cn('mt-1 text-base font-semibold tabular-nums', tone)}>{value}</dd>
  </div>
)
