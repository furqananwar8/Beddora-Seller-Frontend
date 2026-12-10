'use client'

import React from 'react'
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards'
import { PieChart } from '@/design-system/charts'
import { Spinner } from '@/design-system/loaders'
import { TACOS_LIMIT_PCT, type MonthPoint, type PmRow } from './usePmDashboard'

const COLORS = { bar: '#818cf8', barNow: '#4f46e5', loss: '#dc2626', profit: '#16a34a', amber: '#f59e0b' }
const PM_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']
const CHART_HEIGHT = 240

/** `139k` / `-22.9k`: the labels on the bars (the card title names the currency). */
const compact = (value: number) => `${value < 0 ? '-' : ''}${Math.abs(value) >= 1000 ? `${(Math.abs(value) / 1000).toFixed(Math.abs(value) >= 100_000 ? 0 : 1)}k` : Math.round(Math.abs(value))}`

/** Bars are drawn at once: re-streamed figures would otherwise replay the grow-in and look jerky. */
const NO_ANIMATION = { isAnimationActive: false } as const

/** The card with a loader in place of the chart until its section arrives over SSE (`loading`). */
const ChartCard: React.FC<{ title: string; loading?: boolean; children: React.ReactNode }> = ({ title, loading, children }) => (
  <Card className="h-full">
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent>{loading ? <div className="flex items-center justify-center" style={{ height: CHART_HEIGHT }}><Spinner /></div> : children}</CardContent>
  </Card>
)

/** The picked month is drawn darker: it is the month to date, the others are whole months. */
export const SalesByMonthChart: React.FC<{ months?: MonthPoint[]; currency: string }> = ({ months, currency }) => (
  <ChartCard title={`Sales by month (${currency})`} loading={!months}>
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={months ?? []} margin={{ top: 32, right: 16, left: 16, bottom: 4 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
        <YAxis hide />
        <Bar dataKey="sales" radius={[2, 2, 0, 0]} {...NO_ANIMATION}>
          {(months ?? []).map((point, i) => (
            <Cell key={point.label + i} fill={i === (months?.length ?? 0) - 1 ? COLORS.barNow : COLORS.bar} />
          ))}
          <LabelList dataKey="sales" position="top" formatter={(value: number) => compact(value)} style={{ fontSize: 11, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </ChartCard>
)

/** Green above zero, red below it. */
export const NetProfitByMonthChart: React.FC<{ months?: MonthPoint[]; currency: string }> = ({ months, currency }) => (
  <ChartCard title={`Net profit by month (${currency})`} loading={!months}>
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={months ?? []} margin={{ top: 32, right: 16, left: 16, bottom: 32 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} orientation="top" />
        <YAxis hide />
        <ReferenceLine y={0} stroke="#94a3b8" />
        <Bar dataKey="netProfit" radius={[2, 2, 2, 2]} {...NO_ANIMATION}>
          {(months ?? []).map((point, i) => (
            <Cell key={point.label + i} fill={point.netProfit < 0 ? COLORS.loss : COLORS.profit} />
          ))}
          <LabelList dataKey="netProfit" content={ProfitLabel} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </ChartCard>
)

/** The amount above a bar that is up, below one that is down (a bar's own label position cannot flip with its sign). */
const ProfitLabel = ({ x, y, width, height, value }: { x?: string | number; y?: string | number; width?: string | number; height?: string | number; value?: string | number }) => {
  const amount = Number(value ?? 0)
  const top = Number(y ?? 0)
  const tall = Number(height ?? 0)
  // Recharts gives a negative height to bars that go below zero, anchored at y.
  const above = amount >= 0
  const edge = above ? Math.min(top, top + tall) : Math.max(top, top + tall)
  return (
    <text x={Number(x ?? 0) + Number(width ?? 0) / 2} y={edge + (above ? -6 : 14)} textAnchor="middle" fontSize={11} fontWeight={600} fill={above ? COLORS.profit : COLORS.loss}>
      {compact(amount)}
    </text>
  )
}

const firstName = (name: string) => name.split(' ')[0]

export const SalesShareChart: React.FC<{ rows?: PmRow[]; totalUsd: number; currency: string }> = ({ rows, totalUsd, currency }) => {
  const slices = (rows ?? []).map((row, i) => ({ name: firstName(row.manager.name), value: row.sales.salesUsd, share: row.shareOfSales, color: PM_COLORS[i % PM_COLORS.length] }))
  // With no sales every slice is zero and the donut would be blank: draw a grey ring instead.
  const ring = totalUsd > 0 ? slices : [{ name: 'No sales', value: 1, share: 0, color: '#e2e8f0' }]
  return (
    <ChartCard title="Sales share by PM" loading={!rows}>
      <div className="flex items-center gap-4">
        <div className="w-1/2 min-w-[140px]">
          <PieChart
            data={ring}
            height={CHART_HEIGHT}
            innerRadius={56}
            outerRadius={84}
            paddingAngle={0}
            showLegend={false}
            showTooltip={false}
            centerLabel={
              <div className="text-center">
                <div className="text-sm font-bold text-text-primary">{compact(totalUsd)}</div>
                <div className="text-[10px] text-text-muted">{currency} MTD</div>
              </div>
            }
          />
        </div>
        <ul className="flex-1 space-y-2 text-xs">
          {slices.map((slice) => (
            <li key={slice.name} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} />
              <span className="flex-1 truncate text-text-primary">{slice.name}</span>
              <span className="font-semibold tabular-nums text-text-primary">{Math.round(slice.share)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  )
}

/** Amber = just over the payout limit, red = well over; within the limit is green. */
const tacosColor = (pct: number) => (pct <= TACOS_LIMIT_PCT ? COLORS.profit : pct <= TACOS_LIMIT_PCT * 1.1 ? COLORS.amber : COLORS.loss)

export const TacosByPmChart: React.FC<{ rows?: PmRow[] }> = ({ rows }) => {
  // Keyed by manager id: two managers can share a first name.
  const data = (rows ?? []).map((row) => ({ id: row.manager.id, name: firstName(row.manager.name), tacos: row.sales.tacosPct }))
  const nameOf = (id: string) => data.find((point) => point.id === id)?.name ?? id
  return (
    <ChartCard title="TACOS by PM vs limit" loading={!rows}>
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 56, left: 8, bottom: 32 }} barCategoryGap="30%">
          <XAxis type="number" hide domain={[0, (max: number) => Math.max(max * 1.15, TACOS_LIMIT_PCT * 1.5)]} />
          <YAxis type="category" dataKey="id" tickFormatter={nameOf} axisLine={false} tickLine={false} width={72} tick={{ fontSize: 12 }} />
          <ReferenceLine x={TACOS_LIMIT_PCT} stroke="#334155" strokeDasharray="4 3" label={{ value: `Limit ${TACOS_LIMIT_PCT}%`, position: 'insideBottom', dy: 18, fontSize: 11, fill: '#334155' }} />
          {/* minPointSize keeps a 0% manager visible as a sliver instead of an empty row */}
          <Bar dataKey="tacos" radius={[2, 2, 2, 2]} minPointSize={3} {...NO_ANIMATION}>
            {data.map((point) => (
              <Cell key={point.id} fill={tacosColor(point.tacos)} />
            ))}
            <LabelList dataKey="tacos" position="right" formatter={(value: number) => `${value.toFixed(1)}%`} style={{ fontSize: 11, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
