import React from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import type { ForecastFact, ForecastLevel } from '@/services/api/poForecast.api'
import { formatDate } from '@/utils/format'

export const LEVEL_META: Record<ForecastLevel, { label: string; tone: StatusTone; box: string }> = {
  green: { label: 'Recommended', tone: 'success', box: 'border-success-200 bg-success-50 text-success-700' },
  amber: { label: 'Review before approving', tone: 'warning', box: 'border-warning-200 bg-warning-50 text-warning-700' },
  red: { label: 'Not recommended', tone: 'danger', box: 'border-danger-200 bg-danger-50 text-danger-700' },
}

export const VerdictBadge: React.FC<{ level: ForecastLevel; short?: boolean }> = ({ level, short }) => (
  <StatusBadge label={short && level === 'amber' ? 'Review' : LEVEL_META[level].label} tone={LEVEL_META[level].tone} />
)

const MONEY = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })
/** Whole dollars; the forecast is an estimate, cents would only suggest precision it does not have. */
export const cad = (value: number) => MONEY.format(value).replace('CA$', 'CA$').replace('-CA$', '−CA$')
export const pct = (value: number) => `${Math.round(value)}%`
export const months = (days: number) => (days / 30.4375).toFixed(1)
export const day = (value: string | null) => (value ? formatDate(value) : '—')

export const FACT_LEVEL: Record<ForecastFact['level'], { label: string; tone: StatusTone }> = {
  page: { label: 'From page', tone: 'success' },
  calc: { label: 'Calculated', tone: 'info' },
  est: { label: 'Estimate', tone: 'warning' },
  plan: { label: 'Launch plan', tone: 'neutral' },
}
