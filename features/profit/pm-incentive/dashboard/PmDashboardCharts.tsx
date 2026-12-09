'use client'

import React from 'react'
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/design-system/cards'
import { PieChart } from '@/design-system/charts'
import { TACOS_LIMIT_PCT, type MonthPoint, type PmRow } from './usePmDashboard'

const COLORS = { bar: '#818cf8', barNow: '#4f46e5', loss: '#dc2626', profit: '#16a34a', amber: '#f59e0b' }
const PM_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']
const CHART_HEIGHT = 200

/** `$139k` / `-$22.9k`: the labels on the bars. */
const compact = (value: number) => `${value < 0 ? '-' : ''}$${Math.abs(value) >= 1000 ? `${(Math.abs(value) / 1000).toFixed(Math.abs(value) >= 100_000 ? 0 : 1)}k` : Math.round(Math.abs(value))}`

const ChartCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <Card className="h-full">
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
)

/** The picked month is drawn darker: it is the month to date, the others are whole months. */
export const SalesByMonthChart: React.FC<{ months: MonthPoint[] }> = ({ months }) => (
  <ChartCard title="Sales by month (CAD)">
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={months} margin={{ top: 20, right: 8, left: 8, bottom: 0 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
        <YAxis hide />
        <Bar dataKey="sales" radius={[2, 2, 0, 0]}>
          {months.map((point, i) => (
            <Cell key={point.label + i} fill={i === months.length - 1 ? COLORS.barNow : COLORS.bar} />
          ))}
          <LabelList dataKey="sales" position="top" formatter={(value: number) => compact(value)} style={{ fontSize: 11, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </ChartCard>
)

/** Green above zero, red below it. */
export const NetProfitByMonthChart: React.FC<{ months: MonthPoint[] }> = ({ months }) => (
  <ChartCard title="Net profit by month (CAD)">
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <BarChart data={months} margin={{ top: 20, right: 8, left: 8, bottom: 8 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} orientation="top" />
        <YAxis hide />
        <ReferenceLine y={0} stroke="#94a3b8" />
        <Bar dataKey="netProfit" radius={[2, 2, 2, 2]}>
          {months.map((point, i) => (
            <Cell key={point.label + i} fill={point.netProfit < 0 ? COLORS.loss : COLORS.profit} />
          ))}
          <LabelList dataKey="netProfit" position="outside" formatter={(value: number) => compact(value)} style={{ fontSize: 11, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </ChartCard>
)

const firstName = (name: string) => name.split(' ')[0]

export const SalesShareChart: React.FC<{ rows: PmRow[]; totalUsd: number }> = ({ rows, totalUsd }) => {
  const slices = rows.map((row, i) => ({ name: firstName(row.manager.name), value: row.sales.salesUsd, share: row.shareOfSales, color: PM_COLORS[i % PM_COLORS.length] }))
  return (
    <ChartCard title="Sales share by PM">
      <div className="flex items-center gap-4">
        <div className="w-1/2 min-w-[140px]">
          <PieChart
            data={slices}
            height={CHART_HEIGHT}
            innerRadius={48}
            outerRadius={72}
            paddingAngle={0}
            showLegend={false}
            showTooltip={false}
            centerLabel={
              <div className="text-center">
                <div className="text-sm font-bold text-text-primary">{compact(totalUsd)}</div>
                <div className="text-[10px] text-text-muted">MTD</div>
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

export const TacosByPmChart: React.FC<{ rows: PmRow[] }> = ({ rows }) => {
  const data = rows.map((row) => ({ name: firstName(row.manager.name), tacos: row.sales.tacosPct }))
  return (
    <ChartCard title="TACOS by PM vs limit">
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 36, left: 8, bottom: 16 }} barCategoryGap="30%">
          <XAxis type="number" hide domain={[0, (max: number) => Math.max(max, TACOS_LIMIT_PCT * 1.4)]} />
          <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={64} tick={{ fontSize: 12 }} />
          <ReferenceLine x={TACOS_LIMIT_PCT} stroke="#334155" strokeDasharray="4 3" label={{ value: `Limit ${TACOS_LIMIT_PCT}%`, position: 'bottom', fontSize: 11 }} />
          <Bar dataKey="tacos" radius={[2, 2, 2, 2]}>
            {data.map((point) => (
              <Cell key={point.name} fill={tacosColor(point.tacos)} />
            ))}
            <LabelList dataKey="tacos" position="right" formatter={(value: number) => `${value.toFixed(1)}%`} style={{ fontSize: 11, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
