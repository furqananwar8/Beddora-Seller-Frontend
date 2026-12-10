'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { cn } from '@/utils/cn'
import { marketplaceCode } from '@/utils/marketplaces'
import { ProductIdentityCell } from '../../dashboard/ProductIdentityCell'
import { formatAmount, formatMoney } from '../format'
import { ACOS_LIMIT_PCT, TACOS_LIMIT_PCT, type PmRow } from './usePmDashboard'
import type { PmProduct } from './usePmDashboardStream'

const num = 'text-center tabular-nums'
const money = (value: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)
const percent = (value: number, digits = 2) => `${value.toFixed(digits)}%`
/** `CA $1,200 · US $800`: what a figure is made of, one entry per marketplace. */
const MarketplaceSplit: React.FC<{ parts: Array<{ marketplace: string; salesUsd: number }>; currency: string }> = ({ parts, currency }) =>
  parts.length ? (
    <div className="mt-0.5 flex flex-wrap justify-center gap-x-2 text-[11px] font-normal text-text-muted">
      {parts.map((part) => <span key={part.marketplace}>{marketplaceCode(part.marketplace)} {formatMoney(part.salesUsd, currency)}</span>)}
    </div>
  ) : null

const negative = (value: number) => (value < 0 ? 'text-danger-600' : undefined)

type Tone = 'good' | 'near' | 'bad'
/** Green within the limit, amber just over it, red well over (more than 10% past it). */
const toneOf = (value: number, limit: number): Tone => (value <= limit ? 'good' : value <= limit * 1.1 ? 'near' : 'bad')
const TONE_BAR: Record<Tone, string> = { good: 'bg-success-500', near: 'bg-warning-500', bad: 'bg-danger-500' }

/** The figure over a bar that fills as far as the value reaches the limit twice over (the limit is the middle). */
const LimitBar: React.FC<{ value: number; limit: number; digits?: number }> = ({ value, limit, digits = 1 }) => (
  <div className="mx-auto w-28">
    <div className="text-center tabular-nums">{percent(value, digits)}</div>
    <div className="mt-1 h-1.5 rounded-full bg-secondary-100">
      <div className={cn('h-full rounded-full', TONE_BAR[toneOf(value, limit)])} style={{ width: `${Math.min(100, (value / (limit * 2)) * 100)}%` }} />
    </div>
  </div>
)

const SectionCard: React.FC<{ title: string; note?: string; footnote?: string; children: React.ReactNode }> = ({ title, note, footnote, children }) => (
  <Card>
    <CardHeader>
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        {note && <span className="text-xs text-text-muted">{note}</span>}
      </div>
    </CardHeader>
    <CardContent>
      {children}
      {footnote && <p className="mt-2 text-xs text-text-muted">{footnote}</p>}
    </CardContent>
  </Card>
)

export interface ScorecardRow extends PmRow {
  incentivePkr: number
}

/** `rows` is undefined until the scorecard section arrives over SSE: the table shows its loader. */
export const PmScorecardTable: React.FC<{ rows?: ScorecardRow[]; currency: string }> = ({ rows: loaded, currency }) => {
  const rows = loaded ?? []
  const loading = !loaded
  const totalSales = rows.reduce((sum, r) => sum + r.sales.salesUsd, 0)
  const adSpend = rows.reduce((sum, r) => sum + r.sales.adSpendUsd, 0)
  const adSales = rows.reduce((sum, r) => sum + (r.sales.acosPct > 0 ? r.sales.adSpendUsd / (r.sales.acosPct / 100) : 0), 0)
  const totalsByMarketplace = (rows[0]?.byMarketplace ?? []).map(({ marketplace }, i) => ({ marketplace, salesUsd: rows.reduce((sum, r) => sum + (r.byMarketplace[i]?.salesUsd ?? 0), 0) }))
  const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
  return (
    <SectionCard title="PM Scorecard – all managers" footnote={`Bars show each PM against the payout limits (TACOS ${TACOS_LIMIT_PCT}%, ACOS ${ACOS_LIMIT_PCT}%). Green = within limit, amber = just over, red = well over.`}>
      <Table wrapperClassName={TABLE_STATUS_VIEWPORT}>
        <TableHeader>
          <TableRow>
            <TableHead className="text-left">Product manager</TableHead>
            <TableHead className="text-center">SKUs managed</TableHead>
            <TableHead className="text-center">Sales ({currency})</TableHead>
            <TableHead className="text-center">Share of sales</TableHead>
            <TableHead className="text-center">TACOS</TableHead>
            <TableHead className="text-center">ACOS</TableHead>
            <TableHead className="text-center">Incentive (PKR)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(loading || rows.length === 0) && <TableStatusRow colSpan={7} loading={loading}>No product managers yet.</TableStatusRow>}
          {rows.map((r) => (
            <TableRow key={r.manager.id}>
              <TableCell className="text-left font-semibold">{r.manager.name}</TableCell>
              <TableCell className={num}>{formatAmount(r.skus)}</TableCell>
              <TableCell className={num}>{formatMoney(r.sales.salesUsd, currency)}<MarketplaceSplit parts={r.byMarketplace} currency={currency} /></TableCell>
              <TableCell className={num}>{percent(r.shareOfSales, 1)}</TableCell>
              <TableCell><LimitBar value={r.sales.tacosPct} limit={TACOS_LIMIT_PCT} /></TableCell>
              <TableCell><LimitBar value={r.sales.acosPct} limit={ACOS_LIMIT_PCT} /></TableCell>
              <TableCell className={num}>{formatAmount(r.incentivePkr)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter>
            <TableRow>
              <TableCell className="text-left">Total</TableCell>
              <TableCell className={num}>{formatAmount(rows.reduce((sum, r) => sum + r.skus, 0))}</TableCell>
              <TableCell className={num}>{formatMoney(totalSales, currency)}<MarketplaceSplit parts={totalsByMarketplace} currency={currency} /></TableCell>
              <TableCell className={num}>100%</TableCell>
              <TableCell className={num}>{percent(pct(adSpend, totalSales), 1)}</TableCell>
              <TableCell className={num}>{percent(pct(adSpend, adSales), 1)}</TableCell>
              <TableCell className={num}>{formatAmount(rows.reduce((sum, r) => sum + r.incentivePkr, 0))}</TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </SectionCard>
  )
}

const pctOf = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)

const ProductRowView: React.FC<{ product: PmProduct; managerNames: Map<string, string>; currency: string; isChild?: boolean; expanded?: boolean; onToggle?: () => void }> = ({ product, managerNames, currency, isChild, expanded, onToggle }) => {
  const afterStorage = product.netProfit - product.storage
  const managers = product.managerIds.map((id) => managerNames.get(id)).filter(Boolean).join(', ')
  return (
    <TableRow className={cn(isChild && 'bg-secondary-50/40')}>
      <TableCell className="min-w-[280px] max-w-[360px] text-left">
        <ProductIdentityCell product={product} currency={currency} fullSku showUnitStats={false} isChild={isChild} isExpanded={expanded} onToggle={product.children.length ? onToggle : undefined} />
      </TableCell>
      <TableCell className="text-center">{managers || '—'}</TableCell>
      <TableCell className={num}>{formatMoney(product.salesRevenue, currency)}</TableCell>
      <TableCell className={num}>{formatAmount(product.unitsSold)}</TableCell>
      <TableCell className={cn(num, negative(product.margin))}>{percent(product.margin)}</TableCell>
      <TableCell className={cn(num, negative(afterStorage))}>{money(afterStorage, currency)}</TableCell>
      <TableCell className={num}>{percent(pctOf(Math.abs(product.advertisingCost), product.salesRevenue))}</TableCell>
      <TableCell className={num}>{percent(pctOf(Math.abs(product.advertisingCost), product.advertisingSales))}</TableCell>
    </TableRow>
  )
}

/** Products parent-wise, as on the Profit dashboard: a parent row with its SKUs under it. `rows` is undefined until the section arrives. */
export const PmProductsTable: React.FC<{ rows?: PmProduct[]; managerNames: Map<string, string>; currency: string }> = ({ rows, managerNames, currency }) => {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (key: string) => setOpen((previous) => { const next = new Set(previous); if (!next.delete(key)) next.add(key); return next })
  const loading = !rows
  const list = rows ?? []
  const skuCount = list.reduce((sum, row) => sum + (row.children.length || 1), 0)
  return (
    <SectionCard title="Products – all managers (MTD, Settlement)" note={loading ? undefined : `${list.length} parents • ${skuCount} SKUs`} footnote="Selecting a specific PM in the filter shows only that PM's tiles, scorecard row and products.">
      <Table wrapperClassName={TABLE_STATUS_VIEWPORT}>
        <TableHeader>
          <TableRow>
            <TableHead className="text-left">Product</TableHead>
            <TableHead className="text-center">PM manager</TableHead>
            <TableHead className="text-center">Sales</TableHead>
            <TableHead className="text-center">Units</TableHead>
            <TableHead className="text-center">Margin</TableHead>
            <TableHead className="text-center">Net profit after storage</TableHead>
            <TableHead className="text-center">TACOS</TableHead>
            <TableHead className="text-center">ACOS</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(loading || list.length === 0) && <TableStatusRow colSpan={8} loading={loading}>No products sold this month.</TableStatusRow>}
          {list.map((row) => {
            const key = `${row.sku}-${row.marketplace ?? ''}-${row.asin ?? ''}`
            const expanded = open.has(key)
            return (
              <React.Fragment key={key}>
                <ProductRowView product={row} managerNames={managerNames} currency={currency} expanded={expanded} onToggle={() => toggle(key)} />
                {expanded && row.children.map((child) => <ProductRowView key={`${key}/${child.sku}-${child.marketplace ?? ''}`} product={child} managerNames={managerNames} currency={currency} isChild />)}
              </React.Fragment>
            )
          })}
        </TableBody>
      </Table>
    </SectionCard>
  )
}
