'use client'

import React, { useState } from 'react'
import { StatusBadge } from '@/components/status-badge/StatusBadge'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { BarChart } from '@/design-system/charts'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { PoForecast } from '@/services/api/poForecast.api'
import { cn } from '@/utils/cn'
import { cad, day, FACT_LEVEL, LEVEL_META, months, pct } from './poForecastMeta'

type Tab = 'summary' | 'pl' | 'data'

const Panel: React.FC<{ title: string; note?: string; children: React.ReactNode; className?: string }> = ({ title, note, children, className }) => (
  <section className={cn('rounded-lg border border-border bg-surface p-4', className)}>
    <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
    {note && <p className="mb-2 text-xs text-text-muted">{note}</p>}
    <div className={note ? '' : 'mt-2'}>{children}</div>
  </section>
)

const Kpi: React.FC<{ label: string; value: string; sub: string; bad?: boolean }> = ({ label, value, sub, bad }) => (
  <div className="rounded-lg border border-border bg-surface p-3">
    <p className="text-xs text-text-muted">{label}</p>
    <p className={cn('text-xl font-bold', bad ? 'text-danger-600' : 'text-text-primary')}>{value}</p>
    <p className="text-xs text-text-muted">{sub}</p>
  </div>
)

const Num: React.FC<React.ComponentProps<typeof TableCell>> = ({ className, ...props }) => <TableCell className={cn('text-right tabular-nums', className)} {...props} />

const FactsTable: React.FC<{ facts: PoForecast['inputs']['shared'] }> = ({ facts }) => (
  <Table>
    <TableHeader><TableRow><TableHead>Value</TableHead><TableHead className="text-right">Number used</TableHead><TableHead>Level</TableHead><TableHead>Source</TableHead></TableRow></TableHeader>
    <TableBody>
      {facts.map((x) => (
        <TableRow key={x.label}>
          <TableCell>{x.label}</TableCell><Num>{x.value}</Num>
          <TableCell><StatusBadge label={FACT_LEVEL[x.level].label} tone={FACT_LEVEL[x.level].tone} /></TableCell>
          <TableCell className="text-xs text-text-muted">{x.source}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)

/** Every number the forecast used, with where it came from, so a verdict can be checked rather than trusted. */
const DataUsed: React.FC<{ forecast: PoForecast }> = ({ forecast: f }) => (
  <div className="space-y-4">
    <Panel title="Dates and shared values" note="Estimates are set under Settings and replaced as real sources are connected."><FactsTable facts={f.inputs.shared} /></Panel>
    {f.inputs.skus.map((s) => <Panel key={s.sku} title={s.code}><FactsTable facts={s.facts} /></Panel>)}
  </div>
)

export const PoForecastView: React.FC<{ forecast: PoForecast }> = ({ forecast: f }) => {
  const [tab, setTab] = useState<Tab>('summary')
  const { verdict, totals: t, timeline } = f
  const chart = f.months.map((m) => ({ month: m.month, 'Money still out': m.cum < 0 ? Math.round(m.cum) : 0, 'Money back': m.cum >= 0 ? Math.round(m.cum) : 0 }))
  const roiTarget = f.policy.minRoi

  return (
    <div className="space-y-4">
      <SegmentedToggle<Tab> ariaLabel="Forecast view" value={tab} onChange={setTab} options={[{ value: 'summary', label: 'Summary' }, { value: 'pl', label: 'P&L' }, { value: 'data', label: 'Data used' }]} />

      {tab === 'summary' ? (
        <>
          <div className={cn('rounded-lg border p-4', LEVEL_META[verdict.level].box)}>
            <p className="font-semibold">{LEVEL_META[verdict.level].label}</p>
            <ul className="mt-1 list-disc pl-5 text-sm">{verdict.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Total cost of this PO" value={cad(t.invest)} sub="CAD, landed at Amazon" />
            <Kpi label="Cash comes back by" value={timeline.cashBack ? day(timeline.cashBack) : 'Not recovered'} sub={verdict.cashBackDays !== null ? `${months(verdict.cashBackDays)} months after the advance` : ''} bad={!timeline.cashBack} />
            <Kpi label="Expected profit" value={cad(t.profit)} sub={`target ${cad(f.policy.minProfit)}`} bad={t.profit < f.policy.minProfit} />
            <Kpi label="Return on money (ROI)" value={pct(verdict.roi)} sub={`target ${roiTarget}%`} bad={verdict.roi < roiTarget} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel title="Cash position of this PO by month" note="Red = money still out. Green = money back plus profit." className="xl:col-span-2">
              <BarChart data={chart} xKey="month" stacked height={240} yKeys={[{ key: 'Money still out', name: 'Money still out', color: '#dc2626' }, { key: 'Money back', name: 'Money back', color: '#16a34a' }]} />
            </Panel>
            <Panel title="Timeline">
              <ol className="space-y-3 text-sm">
                {([['1. Advance', timeline.payAdvance, 'paid on approval'], ['2. Goods ready', timeline.goodsReady, 'ERD or ARD'], ['3. Ready to sell', timeline.onSale, 'port + days to Amazon'], ['4. Cash back', timeline.cashBack, 'running total turns positive']] as const).map(([label, date, hint]) => (
                  <li key={label} className="border-l-2 border-primary-600 pl-3">
                    <span className="block text-xs text-text-muted">{label}</span>
                    <span className="font-medium text-text-primary">{day(date)}</span>
                    <span className="block text-xs text-text-muted">{hint}</span>
                  </li>
                ))}
                <li className="pl-3 text-xs text-text-muted">All stock sold by {day(timeline.soldOutBy)}</li>
              </ol>
            </Panel>
          </div>
          <Panel title="Products">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead><TableHead className="text-right">Units</TableHead><TableHead className="text-right">Cost / unit</TableHead>
                  <TableHead className="text-right">Sell price</TableHead><TableHead className="text-right">Profit / unit</TableHead><TableHead>Selling from</TableHead><TableHead>Sold out by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {f.lines.map((l) => (
                  <TableRow key={l.sku}>
                    <TableCell className="font-mono text-xs">{l.code}{l.isNew && <span className="ml-2 rounded bg-warning-100 px-1.5 py-0.5 text-[10px] font-semibold text-warning-700">NEW SKU</span>}{l.est && <span className="ml-2 rounded bg-secondary-100 px-1.5 py-0.5 text-[10px] font-semibold text-secondary-700">est.</span>}</TableCell>
                    <Num>{l.units.toLocaleString()}</Num><Num>{l.unit.toFixed(2)}</Num><Num>{l.sellPrice.toFixed(2)}</Num>
                    <Num className={l.profit / l.units < f.policy.minPerUnit ? 'text-danger-600' : ''}>{(l.profit / l.units).toFixed(2)}</Num><TableCell>{day(l.first)}</TableCell><TableCell>{day(l.last)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
          <Panel title="What if things go worse?">
            <Table>
              <TableHeader><TableRow><TableHead>If…</TableHead><TableHead>Cash back by</TableHead><TableHead className="text-right">Profit</TableHead></TableRow></TableHeader>
              <TableBody>
                {f.scenarios.filter((s) => ['Sales 30% slower', 'Price 10% lower'].includes(s.name)).map((s) => (
                  <TableRow key={s.name}><TableCell>{s.name.replace('Sales 30% slower', 'Sales are 30% slower').replace('Price 10% lower', 'Price drops 10%')}</TableCell><TableCell>{s.cashBack ? day(s.cashBack) : <span className="text-danger-600">Not recovered</span>}</TableCell><Num className={s.profit < 0 ? 'text-danger-600' : ''}>{cad(s.profit)}</Num></TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        </>
      ) : tab === 'data' ? (
        <DataUsed forecast={f} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="space-y-4">
            <Panel title="Profit & Loss" note="CAD, % of net sales">
              <Table>
                <TableHeader><TableRow><TableHead>Line</TableHead><TableHead className="text-right">CAD</TableHead><TableHead className="text-right">% net</TableHead></TableRow></TableHeader>
                <TableBody>
                  {([['Gross sales', t.gross], ['Less: returns', -t.ret], ['Net sales', t.net, true], ['Product cost (unit price × PO rate)', -t.prod], ['Freight + duty + clearing', -t.fd], ['Shipment to FBA', -t.ib], ['Fixed PO cost (brokerage, inspection)', -t.fixed], ['Amazon commission', -t.comm], ['FBA fees', -t.fba], ['Marketing', -t.mkt], ['Storage', -t.stor], ['Net profit before tax', t.profit, true], ['Income tax (estimate)', -t.tax], ['Net profit after tax', t.after, true]] as [string, number, boolean?][]).map(([label, value, bold]) => (
                    <TableRow key={label} className={bold ? 'font-semibold' : ''}>
                      <TableCell>{label}</TableCell><Num className={value < -0.5 && !bold ? '' : ''}>{cad(value)}</Num><Num className="text-text-muted">{t.net ? ((value / t.net) * 100).toFixed(1) : '0.0'}%</Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="mt-2 text-xs text-text-muted">{Math.round(t.units).toLocaleString()} units sold. Costs of all {t.qty.toLocaleString()} units are included.</p>
            </Panel>
          </div>
          <div className="space-y-4">
            <Panel title="SKU detail">
              <Table>
                <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead className="text-right">Landed / unit</TableHead><TableHead className="text-right">Profit</TableHead><TableHead className="text-right">ROI</TableHead><TableHead className="text-right">Break-even units</TableHead></TableRow></TableHeader>
                <TableBody>
                  {f.lines.map((l) => (
                    <TableRow key={l.sku}>
                      <TableCell className="font-mono text-xs">{l.code}{l.est && <span className="ml-1 text-[10px] text-text-muted">est.</span>}</TableCell>
                      <Num>{l.unit.toFixed(2)}</Num><Num className={l.profit < 0 ? 'text-danger-600' : ''}>{cad(l.profit)}</Num>
                      <Num className={l.roi < roiTarget ? 'text-danger-600' : ''}>{pct(l.roi)}</Num>
                      <Num>{l.breakEven === null || l.breakEven > l.units ? 'More than ordered' : `${l.breakEven.toLocaleString()} of ${l.units.toLocaleString()}`}</Num>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="mt-2 text-xs text-text-muted">Red = below the {roiTarget}% target. “est.” = freight and duty are estimated from the SKU’s size, not yet from real containers.</p>
            </Panel>
            <Panel title="Risk scenarios">
              <Table>
                <TableHeader><TableRow><TableHead>Scenario</TableHead><TableHead className="text-right">Profit</TableHead><TableHead className="text-right">ROI</TableHead><TableHead>Cash back by</TableHead></TableRow></TableHeader>
                <TableBody>
                  {f.scenarios.map((s) => (
                    <TableRow key={s.name}>
                      <TableCell>{s.name}</TableCell><Num className={s.profit < 0 ? 'text-danger-600' : ''}>{cad(s.profit)}</Num><Num className={s.roi < roiTarget ? 'text-danger-600' : ''}>{pct(s.roi)}</Num>
                      <TableCell>{s.cashBack ? day(s.cashBack) : <span className="text-danger-600">Not recovered</span>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
            <Panel title="Money by month" note="Paid out, received from Amazon, running total">
              <Table>
                <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Paid out</TableHead><TableHead className="text-right">Received</TableHead><TableHead className="text-right">Running total</TableHead></TableRow></TableHeader>
                <TableBody>
                  {f.months.map((m) => (
                    <TableRow key={m.month}><TableCell>{m.month}</TableCell><Num>{cad(m.out)}</Num><Num>{cad(m.in)}</Num><Num className={m.cum < -0.5 ? 'text-danger-600' : 'text-success-700'}>{cad(m.cum)}</Num></TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
          </div>
        </div>
      )}
    </div>
  )
}
