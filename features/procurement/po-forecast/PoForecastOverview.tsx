'use client'

import React from 'react'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { useGetPoForecastOverviewQuery } from '@/services/api/poForecast.api'
import { PoStatusBadge } from '../shared/poMeta'
import type { PoStatus } from '@/services/api/procurement.api'
import { cad, day, pct, VerdictBadge } from './poForecastMeta'

/** Every open Ecommerce · Canada PO with its verdict, so approvers compare before opening one. */
export const PoForecastOverview: React.FC<{ onOpen: (poId: number) => void }> = ({ onOpen }) => {
  const { data, isLoading, isError } = useGetPoForecastOverviewQuery()
  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (isError || !data) return <p className="py-8 text-center text-sm text-danger-600">The forecast could not be loaded.</p>
  const { company } = data

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
      <section className="rounded-lg border border-border bg-surface p-4 xl:col-span-3">
        <h2 className="font-semibold text-text-primary">Open POs</h2>
        <p className="mb-2 text-xs text-text-muted">Ecommerce · Canada. Click a PO to open its forecast.</p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PO</TableHead><TableHead>Supplier</TableHead><TableHead className="text-right">Units</TableHead><TableHead>Status</TableHead>
              <TableHead className="text-right">Total cost</TableHead><TableHead className="text-right">Profit</TableHead><TableHead className="text-right">ROI</TableHead><TableHead>Verdict</TableHead><TableHead>Cash back</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.pos.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-text-muted">No open Ecommerce · Canada purchase orders.</TableCell></TableRow>}
            {data.pos.map((p) => (
              <TableRow key={p.poId}>
                <TableCell><button type="button" className="font-medium text-primary-600 hover:underline" onClick={() => onOpen(p.poId)}>{p.poNo}</button></TableCell>
                <TableCell>{p.supplier}</TableCell>
                <TableCell className="text-right tabular-nums">{p.units.toLocaleString()}</TableCell>
                <TableCell><PoStatusBadge status={p.status as PoStatus} /></TableCell>
                {p.ready ? (
                  <>
                    <TableCell className="text-right tabular-nums">{cad(p.invest)}</TableCell>
                    <TableCell className="text-right tabular-nums">{cad(p.profit)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct(p.roi)}</TableCell>
                    <TableCell><VerdictBadge level={p.level} short /></TableCell>
                    <TableCell>{p.cashBack ? day(p.cashBack) : <span className="text-danger-600">Not recovered</span>}</TableCell>
                  </>
                ) : (
                  <TableCell colSpan={5} className="text-xs text-text-muted">Cannot forecast yet: {p.issues[0]?.text}{p.issues.length > 1 ? ` (+${p.issues.length - 1} more)` : ''}</TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
      <section className="h-fit rounded-lg border border-border bg-surface p-4">
        <h2 className="font-semibold text-text-primary">Company cash with all these POs</h2>
        <dl className="mt-2 divide-y divide-border text-sm">
          <div className="flex justify-between py-2"><dt className="text-text-muted">Bank cash today</dt><dd className="font-medium">{cad(company.bankCash)}</dd></div>
          <div className="flex justify-between py-2"><dt className="text-text-muted">Lowest point</dt><dd className={company.lowest < 0 ? 'font-medium text-danger-600' : 'font-medium'}>{cad(company.lowest)}</dd></div>
          <div className="flex justify-between py-2"><dt className="text-text-muted">On</dt><dd className="font-medium">{day(company.lowestOn)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-text-muted">If the lowest point goes below zero, the PO that causes it is marked Not recommended. Set today’s bank cash in Settings.</p>
      </section>
    </div>
  )
}
