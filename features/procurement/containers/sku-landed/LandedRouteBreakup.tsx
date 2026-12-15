'use client'

import React from 'react'
import { cn } from '@/utils/cn'
import { CountryFlag, type FlagCode } from '@/components/flags/CountryFlag'
import { NamesPreview } from '../../shared/NamesPreview'
import type { CurrencyBreakup, InboundChannel, LandedRoute, SkuLandedRow } from '@/services/api/procurement.api'

const ROUTE_LABEL: Record<LandedRoute, string> = { WAREHOUSE: 'Warehouse', AWD: 'AWD', FLOOR_LOADED: 'Floor loaded' }
const ROUTE_TONE: Record<LandedRoute, string> = { WAREHOUSE: 'bg-warning-100 text-warning-800', AWD: 'bg-primary-100 text-primary-800', FLOOR_LOADED: 'bg-success-100 text-success-800' }
const CHANNEL_LABEL: Record<InboundChannel, string> = { AMAZON_FBA: 'FBA', WALMART_WFS: 'WFS' }
/** The country a currency's containers ship to: AWD and floor loading exist for the USA only. */
const COUNTRY: Record<CurrencyBreakup['currency'], { code: FlagCode; label: string }> = { USD: { code: 'US', label: 'USA' }, CAD: { code: 'CA', label: 'Canada' } }

const amount = (value: number | null) => (value === null ? '–' : value.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const HEADERS = ['Route', 'Container', 'Channel', 'Units', 'Landed', 'AWD / FL', 'Warehouse', 'Shipment', 'Fully loaded']
const cell = 'px-3 py-1.5 text-center align-middle tabular-nums'

/** One currency's route breakup: a row per channel on the warehouse route, one row for AWD and for floor loaded. */
const BreakupBlock: React.FC<{ breakup: CurrencyBreakup }> = ({ breakup }) => (
  <div className="rounded-lg border border-border bg-surface p-3">
    <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-text-muted">
      <CountryFlag code={COUNTRY[breakup.currency].code} title={COUNTRY[breakup.currency].label} className="h-4 w-6" />
      <span>Route breakup ({breakup.currency} per unit)</span>
    </h3>
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-text-muted">
            {HEADERS.map((header) => (
              <th key={header} className="px-3 py-1.5 text-center font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {breakup.groups.flatMap((group) =>
            group.lines.map((line, index) => (
              <tr key={`${group.route}-${line.channel ?? 'fbm'}`} className="border-t border-border/60">
                {index === 0 && (
                  <>
                    <td rowSpan={group.lines.length} className={cell}>
                      <span className={cn('rounded px-2 py-0.5 text-xs font-semibold', ROUTE_TONE[group.route])}>{ROUTE_LABEL[group.route]}</span>
                    </td>
                    <td rowSpan={group.lines.length} className={cell}>
                      <NamesPreview
                        items={group.containers.map((container) => ({
                          label: container.containerNumber ?? `#${container.id}`,
                          href: `/dashboard/containers/${container.id}`,
                          value: String(container.units),
                          detail: `Landed ${amount(container.unitCost)} ${breakup.currency} / unit`,
                        }))}
                        title={`${ROUTE_LABEL[group.route]} · Containers`}
                        valueLabel="Units"
                        total={String(group.units)}
                        max={2}
                      />
                    </td>
                  </>
                )}
                <td className={cell}>{group.route === 'WAREHOUSE' ? (line.channel ? CHANNEL_LABEL[line.channel] : 'FBM') : 'FBA'}</td>
                {index === 0 && (
                  <>
                    <td rowSpan={group.lines.length} className={cell}>
                      {group.units}
                    </td>
                    <td rowSpan={group.lines.length} className={cell}>
                      {amount(group.landed)}
                    </td>
                    <td rowSpan={group.lines.length} className={cell}>
                      {amount(group.routeFee)}
                    </td>
                  </>
                )}
                <td className={cell}>{amount(line.warehouse)}</td>
                <td className={cell}>{amount(line.shipment)}</td>
                <td className={cn(cell, 'font-semibold')}>{amount(line.fullyLoaded)}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
    <p className="mt-2 text-xs text-text-muted">Fully loaded = landed + AWD / floor-loading fee + warehouse overhead + shipment. Overhead and shipment apply to the warehouse route only.</p>
  </div>
)

/** Under an opened SKU: its USA breakup, then Canada's (the same layout) when it has landed cost there. */
export const LandedRouteBreakup: React.FC<{ row: SkuLandedRow }> = ({ row }) => {
  const blocks = [row.breakup.USD, row.breakup.CAD].filter((breakup): breakup is CurrencyBreakup => Boolean(breakup))
  if (blocks.length === 0) return <p className="text-sm text-text-muted">No container counted for this SKU yet, so there is nothing to break up.</p>
  return (
    <div className="space-y-3">
      {blocks.map((breakup) => (
        <BreakupBlock key={breakup.currency} breakup={breakup} />
      ))}
    </div>
  )
}
