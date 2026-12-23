'use client'

import React from 'react'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthLabel } from '@/components/month-picker/MonthPicker'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import { useGetSkuLandedOpexBreakdownQuery, type OpexCountry } from '@/services/api/procurement.api'
import { formatCbmPerPiece } from '@/utils/cartonMetrics'

export interface OverheadTarget {
  sku: string
  country: OpexCountry
  cbmPerPiece: number
  /** The value the table shows; null while there is no rate. */
  current: number | null
}

const COUNTRY: Record<OpexCountry, { label: string; cost: string }> = { CA: { label: 'Canada', cost: 'Warehouse overhead' }, US: { label: 'USA', cost: '3PL payments' } }
const number = (value: number) => value.toLocaleString('en-CA', { maximumFractionDigits: 2 })
const cell = 'px-3 py-1.5 text-right tabular-nums'

/** How a SKU's warehouse overhead is formed: each month's cost and delivered CBM, the running rate, and that rate x its CBM per piece. */
export const OverheadBreakdownModal: React.FC<{ target: OverheadTarget | null; month: string; onClose: () => void }> = ({ target, month, onClose }) => {
  const { data, isFetching, isError } = useGetSkuLandedOpexBreakdownQuery(month, { skip: !target })
  const country = target ? data?.countries[target.country] : undefined
  const money = (value: number) => formatCurrencyAmount(data?.currency ?? 'CAD', value)
  let cost = 0
  let cbm = 0
  const months = (country?.months ?? []).map((each) => {
    cost += each.cost
    cbm += each.cbm
    return { ...each, label: monthLabel(each.month), rate: cbm > 0 ? Math.round((cost / cbm) * 100) / 100 : null }
  })

  return (
    <Modal isOpen={target !== null} onClose={onClose} title={target ? `Warehouse overhead · ${target.sku} (${COUNTRY[target.country].label})` : ''} size="2xl">
      {isError ? (
        <p className="text-sm text-danger-600">Could not load the breakdown.</p>
      ) : !target || !country || isFetching ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-4 text-sm">
          <p className="rounded-lg border border-border px-4 py-3 text-text-secondary">
            {country.ratePerCbm === null ? (
              <>No container was delivered to {COUNTRY[target.country].label} in these months, so there is no rate yet.</>
            ) : (
              <>
                {money(country.cost)} ÷ {number(country.cbm)} CBM = <b className="text-text-primary">{money(country.ratePerCbm)} per CBM</b>, × {formatCbmPerPiece(target.cbmPerPiece)} CBM per piece ={' '}
                <b className="text-text-primary">{money(country.ratePerCbm * target.cbmPerPiece)}</b>
              </>
            )}
            {target.current !== null && <span className="block text-xs text-text-muted">The table shows {money(target.current)}; a past day keeps the value saved on that day.</span>}
          </p>
          <div className="h-64" role="img" aria-label="Monthly cost, delivered CBM and running rate per CBM; the same figures are in the table below">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={months}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="cost" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="cbm" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar yAxisId="cost" dataKey="cost" name={`${COUNTRY[target.country].cost} (${data!.currency})`} fill="#2563eb" />
                <Bar yAxisId="cbm" dataKey="cbm" name="Delivered CBM" fill="#f59e0b" />
                <Line yAxisId="cbm" dataKey="rate" name="Running rate / CBM" stroke="#16a34a" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="max-h-[35vh] overflow-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  <th className="px-3 py-1.5 text-left font-medium">Month</th>
                  <th className={cell}>{COUNTRY[target.country].cost}</th>
                  <th className={cell}>Delivered CBM</th>
                  <th className={cell}>Running rate / CBM</th>
                </tr>
              </thead>
              <tbody>
                {months.map((each) => (
                  <tr key={each.month} className="border-b border-border/60">
                    <td className="px-3 py-1.5">{each.label}</td>
                    <td className={cell}>{money(each.cost)}</td>
                    <td className={cell}>{number(each.cbm)}</td>
                    <td className={cell}>{each.rate === null ? '—' : money(each.rate)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border font-semibold">
                <tr>
                  <td className="px-3 py-1.5">Total</td>
                  <td className={cell}>{money(country.cost)}</td>
                  <td className={cell}>{number(country.cbm)}</td>
                  <td className={cell}>{country.ratePerCbm === null ? '—' : money(country.ratePerCbm)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Modal>
  )
}
