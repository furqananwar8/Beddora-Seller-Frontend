'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Factory, Ship, Truck, Anchor, type LucideIcon } from 'lucide-react'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import type { LandedJourneyLine, LandedJourneyStage, SkuLandedJourney } from '@/services/api/procurement.api'
import { CONTAINER_ROUTES } from '../routes'
import { WORLD_DOTS_PATH, WORLD_DOTS_VIEWBOX } from './worldDots'

/** A stage lists this many lines as tags; a busier one folds the rest into one "+N more" pill. */
const MAX_TAGS = 8
const FOLDED_TAGS = 3

interface StageStyle {
  title: string
  icon: LucideIcon
  /** Pin and tag accents (Tailwind classes, written out so they are kept in the build). */
  pin: string
  tag: string
  amount: string
}

const STAGES: Array<{ id: LandedJourneyStage } & StageStyle> = [
  {
    id: 'supplier',
    title: 'Supplier',
    icon: Factory,
    pin: 'bg-sky-100 text-sky-950',
    tag: 'border-sky-300/50',
    amount: 'text-sky-200',
  },
  {
    id: 'ocean',
    title: 'Origin & ocean',
    icon: Ship,
    pin: 'bg-sky-400 text-sky-950',
    tag: 'border-sky-400/50',
    amount: 'text-sky-300',
  },
  {
    id: 'port',
    title: 'Port & customs',
    icon: Anchor,
    pin: 'bg-indigo-300 text-indigo-950',
    tag: 'border-indigo-300/50',
    amount: 'text-indigo-200',
  },
  {
    id: 'inland',
    title: 'Trucking',
    icon: Truck,
    pin: 'bg-teal-300 text-teal-950',
    tag: 'border-teal-300/50',
    amount: 'text-teal-200',
  },
]

/** Per-unit amounts are small: two decimals, three below ten cents so a 0.055 line is not shown as 0.06. */
const unit = (value: number) => value.toFixed(value > 0 && value < 0.1 ? 3 : 2)

const BASIS = {
  cbm: 'its share of the container volume (CBM)',
  value: 'its share of the goods value',
} as const

/** The popover a line opens: the payment, the arithmetic and whether it counts yet. */
const LineDetail: React.FC<{
  line: LandedJourneyLine
  units: number
  align: 'left' | 'right'
}> = ({ line, units, align }) => {
  const money = (value: number) => formatCurrencyAmount(line.currency, value)
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute top-full z-30 mt-1 hidden w-72 rounded-xl border border-slate-600 bg-slate-950 p-3 text-left shadow-xl group-focus-within/line:block group-hover/line:block ${align === 'right' ? 'right-0' : 'left-0'}`}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-slate-50">{line.label}</span>
        <span className="font-semibold tabular-nums text-slate-50">+{unit(line.perUnit)}</span>
      </span>
      {line.payment ? (
        <span className="mt-1 block text-xs text-slate-400">
          {line.payment.requestNo} · {line.payment.partner}
          {line.payment.invoiceNo ? ` · ${line.payment.invoiceNo}` : ''}
        </span>
      ) : (
        <span className="mt-1 block text-xs text-slate-400">{line.container.containerNumber ?? line.container.containerNo}</span>
      )}
      <span className="mt-1 block text-xs text-sky-300">
        {line.kind === 'payment' && line.share !== null ? (
          <>
            {money(line.amount)}
            {line.original ? ` (${formatCurrencyAmount(line.original.currency, line.original.amount)})` : ''} × {(line.share * 100).toFixed(2)}% ({line.basis ? BASIS[line.basis] : ''}) = {money(line.skuAmount)}, ÷{' '}
            {units} units
          </>
        ) : (
          <>
            {money(line.skuAmount)} ÷ {units} units
          </>
        )}
      </span>
      <span className={`mt-1.5 inline-block ds-circle px-2 text-[10px] font-semibold leading-5 ${line.counted ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'}`}>
        {line.counted ? 'Counted' : 'Pending approval: not in the landed cost yet'}
      </span>
    </span>
  )
}

const LineTag: React.FC<{
  line: LandedJourneyLine
  style: StageStyle
  units: number
  align: 'left' | 'right'
}> = ({ line, style, units, align }) => (
  <span className="group/line relative inline-flex">
    <button
      type="button"
      className={`flex items-center gap-2 ds-circle border bg-slate-800/80 py-1 pl-3 pr-3 text-xs font-medium text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${line.counted ? style.tag : 'border-dashed border-amber-400 bg-amber-950/40 opacity-80'}`}
    >
      <span className="max-w-[10rem] truncate">{line.label}</span>
      <b className={`tabular-nums ${line.counted ? style.amount : 'text-amber-300'}`}>+{unit(line.perUnit)}</b>
    </button>
    <LineDetail line={line} units={units} align={align} />
  </span>
)

/** The lines past the first few, opened as one list (hover, focus or tap) with each line's payment and a link to the full analysis. */
const MoreLines: React.FC<{
  lines: LandedJourneyLine[]
  style: StageStyle
  units: number
  currency: string
  /** The containers these lines come from: each gets its own link to its cost analysis. */
  containers: Array<{ containerNo: string; label: string }>
  align: 'left' | 'right'
}> = ({ lines, style, units, currency, containers, align }) => {
  const [pinned, setPinned] = useState(false)
  const counted = lines.filter((line) => line.counted)
  const pending = lines.length - counted.length
  const sum = counted.reduce((total, line) => total + line.perUnit, 0)
  return (
    <span className="group/more relative inline-flex">
      <button
        type="button"
        aria-expanded={pinned}
        onClick={() => setPinned((open) => !open)}
        className={`flex items-center gap-2 whitespace-nowrap ds-circle border border-dashed bg-slate-900 px-3 py-1 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${style.tag} ${style.amount}`}
      >
        +{lines.length} more
        <b className="tabular-nums text-slate-100">+{unit(sum)}</b>
        {pending > 0 && <span className="text-amber-300">{pending} pending</span>}
      </button>
      <span className={`absolute top-full z-30 w-[22rem] max-w-[85vw] pt-2 ${pinned ? 'block' : 'hidden group-focus-within/more:block group-hover/more:block'} ${align === 'right' ? 'right-0' : 'left-0'}`}>
        <span className="block rounded-xl border border-slate-600 bg-slate-950 p-3 shadow-xl">
          <span className="mb-1 flex items-baseline justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${style.amount}`}>More lines · {lines.length}</span>
            <b className="tabular-nums text-slate-50">+{unit(sum)}</b>
          </span>
          <span className="block max-h-64 overflow-y-auto">
            {lines.map((line) => (
              <span key={line.key} className="flex items-start justify-between gap-3 border-t border-slate-800 py-1.5">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-100">
                    {line.label}
                    {!line.counted && <span className="ml-1.5 ds-circle bg-amber-950 px-1.5 text-[10px] text-amber-300">pending</span>}
                  </span>
                  <span className="block truncate text-[11px] text-slate-400">{line.payment ? `${line.payment.requestNo} · ${line.payment.partner}` : (line.container.containerNumber ?? line.container.containerNo)}</span>
                  {line.share !== null && (
                    <span className="block text-[11px] text-sky-300">
                      {formatCurrencyAmount(currency, line.amount)} × {(line.share * 100).toFixed(2)}% = {formatCurrencyAmount(currency, line.skuAmount)}, ÷ {units} units
                    </span>
                  )}
                </span>
                <b className={`shrink-0 text-xs tabular-nums ${line.counted ? 'text-slate-100' : 'text-amber-300'}`}>+{unit(line.perUnit)}</b>
              </span>
            ))}
          </span>
          {containers.length > 0 && (
            <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-slate-800 pt-2">
              <span className="text-[11px] text-slate-400">Every payment and its arithmetic</span>
              <span className="flex flex-wrap gap-1.5">
                {containers.map((container) => (
                  <Link
                    key={container.containerNo}
                    href={CONTAINER_ROUTES.costAnalysisOf(container.containerNo)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-2.5 py-1 text-xs font-bold text-sky-950 hover:bg-sky-300"
                  >
                    {containers.length > 1 ? `Cost analysis · ${container.label}` : 'Open full cost analysis'} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                ))}
              </span>
            </span>
          )}
        </span>
      </span>
    </span>
  )
}

interface LandedJourneyProps {
  journey: SkuLandedJourney
  /** The value the SKU Landed table shows, so a difference with the lines (a day's snapshot) is not a surprise. */
  tableValue: number
}

/** A SKU's landed cost as a journey: supplier, ocean, port and customs, trucking. Each stop shows what it added, per unit, and every payment line behind it. */
export const LandedJourney: React.FC<LandedJourneyProps> = ({ journey, tableValue }) => {
  const { currency, units, lines } = journey
  const money = (value: number) => formatCurrencyAmount(currency, value)
  const perStage = useMemo(
    () =>
      STAGES.map((stage) => {
        const own = lines.filter((line) => line.stage === stage.id)
        // Biggest first, pending last, so the tags that stay visible are the ones that matter
        const sorted = [...own].sort((a, b) => Number(b.counted) - Number(a.counted) || b.perUnit - a.perUnit)
        const folded = sorted.length > MAX_TAGS
        return {
          stage,
          sorted,
          shown: folded ? sorted.slice(0, FOLDED_TAGS) : sorted,
          rest: folded ? sorted.slice(FOLDED_TAGS) : [],
          sum: own.filter((line) => line.counted).reduce((total, line) => total + line.perUnit, 0),
          pending: own.filter((line) => !line.counted).reduce((total, line) => total + line.perUnit, 0),
        }
      }),
    [lines]
  )
  const fob = perStage[0].sum
  const total = perStage.reduce((sum, stage) => sum + stage.sum, 0)
  const pendingTotal = perStage.reduce((sum, stage) => sum + stage.pending, 0)
  const differs = Math.abs(total - tableValue) >= 0.01

  if (lines.length === 0) return <p className="text-text-muted">No container is counted for this SKU yet, so there is no journey to show.</p>

  return (
    <div className="relative rounded-2xl border border-slate-800 bg-gradient-to-br from-[#10234a] via-[#0b1630] to-[#081024] p-5 text-slate-200">
      <svg viewBox={WORLD_DOTS_VIEWBOX} preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full opacity-45" aria-hidden>
        <path d={WORLD_DOTS_PATH} stroke="#4a7ab8" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <div className="relative mb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
          Landed cost per unit · {journey.containers.length} {journey.containers.length === 1 ? 'container' : 'containers'} · {units} units
        </p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-lg font-semibold text-slate-400">{currency}</span>
          <span className="text-5xl font-bold tabular-nums text-slate-50">{total.toFixed(2)}</span>
        </p>
        <p className="mt-1 text-xs text-slate-400">
          FOB {fob.toFixed(2)} + {(total - fob).toFixed(2)} expenses
          {pendingTotal > 0 && <span className="text-amber-300"> · {unit(pendingTotal)} more once pending payments are approved</span>}
        </p>
      </div>

      <ol className="relative grid gap-x-4 gap-y-6 md:grid-cols-4">
        {perStage.map(({ stage, shown, rest, sum }, index) => {
          const Icon = stage.icon
          const align = index >= 2 ? 'right' : 'left'
          const empty = shown.length === 0
          return (
            <li key={stage.id} className={`relative flex min-w-0 flex-col gap-2 ${empty ? 'opacity-50' : ''}`}>
              {index < STAGES.length - 1 && <span className="absolute left-12 right-[-1rem] top-6 hidden h-px border-t-2 border-dashed border-sky-400/50 md:block" aria-hidden />}
              <div className="relative flex items-center gap-3">
                <span className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center ds-circle shadow-[0_0_18px_rgba(56,189,248,.35)] ${stage.pin}`}>
                  <Icon className="h-5 w-5" aria-hidden />
                  {shown.length + rest.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center ds-circle bg-slate-950 px-1 text-[10px] font-bold text-slate-100 ring-1 ring-slate-600">
                      {shown.length + rest.length}
                    </span>
                  )}
                </span>
                <div className="relative z-10 min-w-0 rounded-md bg-[#0c1832] pr-2">
                  <p className="truncate text-sm font-semibold text-slate-50">{stage.title}</p>
                  <p className={`text-xs font-semibold tabular-nums ${stage.amount}`}>{index === 0 ? sum.toFixed(2) : `+${unit(sum)}`}</p>
                </div>
              </div>
              <div className="flex flex-col items-start gap-1.5 border-l border-slate-700 pl-3 ml-6">
                {shown.map((line) => (
                  <LineTag key={line.key} line={line} style={stage} units={units} align={align} />
                ))}
                {rest.length > 0 && <MoreLines lines={rest} style={stage} units={units} currency={currency} containers={[...new Map(rest.map((line) => [line.container.containerNo, { containerNo: line.container.containerNo, label: line.container.containerNumber ?? line.container.containerNo }])).values()]} align={align} />}
                {empty && <span className="text-xs text-slate-500">Nothing added yet</span>}
              </div>
            </li>
          )
        })}
      </ol>

      <div className="relative mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm">
        <p className="text-slate-300">
          <span className="tabular-nums">{fob.toFixed(2)}</span> <span className="text-slate-500">FOB</span>
          {perStage.slice(1).map(({ stage, sum }) => (
            <React.Fragment key={stage.id}>
              {' '}
              + <span className="tabular-nums">{sum.toFixed(2)}</span> <span className="text-slate-500">{stage.title.toLowerCase()}</span>
            </React.Fragment>
          ))}{' '}
          = <b className="text-base text-sky-300">{money(total)}</b>
        </p>
        <p className="text-xs text-slate-400">
          {journey.containers.map((container, index) => (
            <React.Fragment key={container.id}>
              {index > 0 && ', '}
              <Link href={CONTAINER_ROUTES.detail(container.id)} target="_blank" rel="noopener noreferrer" className="font-mono text-sky-300 underline-offset-2 hover:underline">
                {container.containerNumber ?? container.containerNo}
              </Link>
            </React.Fragment>
          ))}
        </p>
      </div>
      {differs && <p className="mt-2 text-xs text-slate-400">The table shows {money(tableValue)}: the value recorded for that day. The journey is worked out from the containers and payments as they are now.</p>}
    </div>
  )
}
