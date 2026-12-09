'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableStatusRow, TABLE_STATUS_VIEWPORT } from '@/design-system/tables'
import { cn } from '@/utils/cn'
import { ProductIdentityCell } from '../../dashboard/ProductIdentityCell'
import { formatAmount, formatUsd } from '../format'
import { ACOS_LIMIT_PCT, TACOS_LIMIT_PCT, type PmRow, type ProductRow } from './usePmDashboard'

const num = 'text-center tabular-nums'
const money = (value: number) => `${value < 0 ? '-' : ''}$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const percent = (value: number, digits = 2) => `${value.toFixed(digits)}%`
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

export const PmScorecardTable: React.FC<{ rows: ScorecardRow[]; loading: boolean }> = ({ rows, loading }) => {
  const totalSales = rows.reduce((sum, r) => sum + r.sales.salesUsd, 0)
  const adSpend = rows.reduce((sum, r) => sum + r.sales.adSpendUsd, 0)
  const adSales = rows.reduce((sum, r) => sum + (r.sales.acosPct > 0 ? r.sales.adSpendUsd / (r.sales.acosPct / 100) : 0), 0)
  const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
  return (
    <SectionCard title="PM Scorecard – all managers" footnote={`Bars show each PM against the payout limits (TACOS ${TACOS_LIMIT_PCT}%, ACOS ${ACOS_LIMIT_PCT}%). Green = within limit, amber = just over, red = well over.`}>
      <Table wrapperClassName={TABLE_STATUS_VIEWPORT}>
        <TableHeader>
          <TableRow>
            <TableHead className="text-left">Product manager</TableHead>
            <TableHead className="text-center">SKUs managed</TableHead>
            <TableHead className="text-center">Sales (USD)</TableHead>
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
              <TableCell className={num}>{formatUsd(r.sales.salesUsd)}</TableCell>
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
              <TableCell className={num}>{formatUsd(totalSales)}</TableCell>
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

export const PmProductsTable: React.FC<{ rows: ProductRow[]; loading: boolean }> = ({ rows, loading }) => (
  <SectionCard title="Products – all managers (MTD, Settlement)" note={`${rows.length} products`} footnote="Selecting a specific PM in the filter shows only that PM's tiles, scorecard row and products.">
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
        {(loading || rows.length === 0) && <TableStatusRow colSpan={8} loading={loading}>No products sold this month.</TableStatusRow>}
        {rows.map(({ row, manager, tacosPct, acosPct, netProfitAfterStorage }) => (
          <TableRow key={`${row.sku}-${row.marketplace ?? ''}`}>
            <TableCell className="min-w-[280px] max-w-[360px] text-left">
              <ProductIdentityCell product={row} currency="USD" fullSku showUnitStats={false} />
            </TableCell>
            <TableCell className="text-center">{manager?.name ?? '—'}</TableCell>
            <TableCell className={num}>{formatUsd(row.salesRevenue)}</TableCell>
            <TableCell className={num}>{formatAmount(row.unitsSold)}</TableCell>
            <TableCell className={cn(num, negative(row.margin))}>{percent(row.margin)}</TableCell>
            <TableCell className={cn(num, negative(netProfitAfterStorage))}>{money(netProfitAfterStorage)}</TableCell>
            <TableCell className={num}>{percent(tacosPct)}</TableCell>
            <TableCell className={num}>{percent(acosPct)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </SectionCard>
)
