'use client'

import React, { useMemo, useState } from 'react'
import { StatusBadge, type StatusTone } from '@/components/status-badge/StatusBadge'
import { ChartPalette } from '@/design-system/charts/ChartPalette'
import { KpiCard } from '@/design-system/kpi'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { useGetPerfQuery, type PerfHint, type PerfRow } from '@/services/api/systemMonitor.api'
import { cn } from '@/utils/cn'
import { SeriesChart } from './charts'
import { formatCount } from './monitorMeta'
import { Panel, ScrollArea } from './Panel'
import { networkVerdict, useNetworkProbe } from './useNetworkProbe'

const POLL_MS = 5000
const RANGES = [{ minutes: 5, label: '5 min' }, { minutes: 15, label: '15 min' }, { minutes: 60, label: '1 hour' }]
const HINT_TONE: Record<PerfHint['severity'], StatusTone> = { danger: 'danger', warning: 'warning', info: 'info' }
const clock = (t: number) => new Date(t).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const ms = (value: number) => (value >= 10_000 ? `${(value / 1000).toFixed(0)} s` : value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`)
const slow = (value: number) => (value >= 1000 ? 'text-danger-700' : value >= 300 ? 'text-warning-700' : undefined)

/** One ranked table: what took the server the most time in total. `total` is calls x average, the best "who is hogging us" measure. */
const RankedTable: React.FC<{ rows: PerfRow[]; what: string; extra?: (row: PerfRow) => React.ReactNode; extraHead?: string }> = ({ rows, what, extra, extraHead }) =>
  rows.length === 0 ? (
    <p className="text-sm text-text-muted">Nothing recorded yet. Numbers appear as the app is used.</p>
  ) : (
    <ScrollArea>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{what}</TableHead>
            <TableHead>Times</TableHead>
            <TableHead>Total time</TableHead>
            <TableHead>Average</TableHead>
            <TableHead>Slowest 1 in 20</TableHead>
            <TableHead>Worst</TableHead>
            {extraHead && <TableHead>{extraHead}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell className="max-w-md break-all font-mono text-xs">{row.key}</TableCell>
              <TableCell className="font-mono text-sm">{formatCount(row.count)}</TableCell>
              <TableCell className="font-mono text-sm font-semibold">{ms(row.totalMs)}</TableCell>
              <TableCell className={cn('font-mono text-sm', slow(row.avgMs))}>{ms(row.avgMs)}</TableCell>
              <TableCell className={cn('font-mono text-sm', slow(row.p95Ms))}>{ms(row.p95Ms)}</TableCell>
              <TableCell className={cn('font-mono text-sm', slow(row.maxMs))}>{ms(row.maxMs)}</TableCell>
              {extra && <TableCell className="font-mono text-sm">{extra(row)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollArea>
  )

/**
 * System > Jobs & Redis > Performance: is the server stalling, and which request, query or job is to blame; and is the
 * way from the browser to the VPS slow or is our code. Polls every 5 s while open; the browser pings the server on its own.
 */
export const PerformanceTab: React.FC = () => {
  const [minutes, setMinutes] = useState(60)
  const { data } = useGetPerfQuery(minutes, { pollingInterval: POLL_MS })
  const network = useNetworkProbe()
  const verdict = networkVerdict(network)

  const system = useMemo(() => (data?.series ?? []).map((s) => ({ at: clock(s.t), 'Pause (p99)': s.lagP99Ms, 'Longest pause': s.lagMaxMs, 'CPU %': s.cpuPct, 'Memory MB': s.rssMb, 'Requests running': s.inflight })), [data])
  const machine = useMemo(() => (data?.series ?? []).map((s) => ({ at: clock(s.t), 'Machine CPU %': s.hostCpuPct, 'Stolen %': s.stealPct ?? 0, 'Memory %': s.hostMemPct })), [data])
  const path = useMemo(() => network.filter((r) => !r.failed).map((r) => ({ at: clock(r.at), 'Connect (incl. TLS)': r.connect, 'Wait for first byte': r.wait, Download: r.download, 'Server pause': r.serverLag })), [network])

  if (!data) return <p className="text-sm text-text-muted">Loading…</p>
  const now = data.now
  const stalled = (now?.lagP99Ms ?? 0) >= 100
  const urgent = data.hints.filter((hint) => hint.severity === 'danger').length
  const { host, db, redis, connections } = data

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Server pause" value={now ? ms(now.lagP99Ms) : '—'} subtitle={stalled ? 'main thread is being blocked' : 'how long the server stalls at a time (under 100 ms is healthy)'} className={stalled ? 'border-danger-200 bg-danger-50' : undefined} />
        <KpiCard title="CPU used" value={now ? `${now.cpuPct}%` : '—'} subtitle="of one core; near 100% means the server is the bottleneck" className={(now?.cpuPct ?? 0) >= 90 ? 'border-warning-200 bg-warning-50' : undefined} />
        <KpiCard title="Requests running now" value={now ? formatCount(now.inflight) : '—'} subtitle="API calls in progress on this server" />
        <KpiCard title="Memory" value={now ? `${formatCount(now.rssMb)} MB` : '—'} subtitle={now ? `${formatCount(now.heapMb)} MB of it is live data` : undefined} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-text-muted">Tables and rankings cover the last</span>
        {RANGES.map((range) => (
          <button key={range.minutes} type="button" onClick={() => setMinutes(range.minutes)} aria-pressed={minutes === range.minutes} className={cn('rounded-md border px-3 py-1 text-xs font-medium', minutes === range.minutes ? 'border-text-primary bg-text-primary text-white' : 'border-border bg-surface text-text-muted')}>
            {range.label}
          </button>
        ))}
      </div>

      {urgent > 0 && <div role="alert" className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{urgent} urgent {urgent === 1 ? 'problem' : 'problems'} right now. See &quot;What to do&quot;.</div>}

      <Panel title="What to do" subtitle="Worked out from the numbers below. The first line is the most urgent.">
        {data.hints.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing stands out right now.</p>
        ) : (
          <ul className="space-y-2">
            {data.hints.map((hint) => (
              <li key={`${hint.subject}-${hint.advice}`} className="flex items-start gap-3 text-sm">
                <StatusBadge label={hint.severity === 'danger' ? 'Urgent' : hint.severity === 'warning' ? 'Fix' : 'Note'} tone={HINT_TONE[hint.severity]} />
                <div>
                  <span className="font-mono text-xs font-semibold text-text-primary">{hint.subject}</span>
                  <span className="text-text-muted"> — {hint.advice}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Is the server stalling?" subtitle="Server pause is how late the server answers even a tiny task. Spikes here mean one piece of work is hogging the main thread; match the time with the tables below.">
        <SeriesChart data={system} lines={[{ key: 'Pause (p99)', label: 'Pause (p99)', color: ChartPalette.danger }, { key: 'Longest pause', label: 'Longest pause', color: ChartPalette.warning }]} unit=" ms" label="Server pause over time" />
        <SeriesChart data={system} lines={[{ key: 'CPU %', label: 'CPU %', color: ChartPalette.primary }, { key: 'Requests running', label: 'Requests running', color: ChartPalette.accent }]} unit="" label="CPU and requests running over time" height={140} />
      </Panel>

      <Panel title="From the browser to the VPS" subtitle="Your browser sends a tiny request every 5 seconds. If it is slow while the server is not stalling, the problem is the way there, not our code.">
        {verdict && (
          <div className={cn('mb-3 rounded-md border px-3 py-2 text-sm', verdict.tone === 'success' ? 'border-success-200 bg-success-50 text-success-700' : verdict.tone === 'warning' ? 'border-warning-200 bg-warning-50 text-warning-700' : 'border-danger-200 bg-danger-50 text-danger-700')}>{verdict.text}</div>
        )}
        <SeriesChart
          data={path}
          lines={[
            { key: 'Connect (incl. TLS)', label: 'Connect (incl. TLS)', color: ChartPalette.neutral },
            { key: 'Wait for first byte', label: 'Wait for first byte', color: ChartPalette.primary },
            { key: 'Download', label: 'Download', color: ChartPalette.success },
            { key: 'Server pause', label: 'Server pause', color: ChartPalette.danger },
          ]}
          unit=" ms"
          label="Time for a tiny request to reach the server and come back"
        />
        <p className="mt-2 text-xs text-text-muted">Shows your own connection only. Someone in another city may see a different line, so ask them to open this tab too.</p>
      </Panel>

      <Panel title="Slowest requests (API)" subtitle="Ranked by total time spent, so a quick call made thousands of times shows up next to a slow call made twice. Frequent and slow GETs are the ones to cache.">
        <RankedTable rows={data.http} what="Request" />
      </Panel>

      <Panel title="Database queries" subtitle="Which table and action keep the database busy.">
        <RankedTable rows={data.queries} what="Query" />
      </Panel>

      <Panel title="Background jobs" subtitle="How long each kind of job ran in the last hour. Jobs that run in the main process compete with page loads; frequent ones are candidates to run less often or in their own process.">
        <RankedTable rows={data.jobs} what="Queue · job" extraHead="Failed" extra={(row) => ('failed' in row ? String((row as { failed: number }).failed) : '')} />
      </Panel>

      <Panel title="Recent stalls" subtitle="Each time the server froze for 200 ms or more, with what was running when it came back. The first request or job listed is the likeliest cause, not a proof: a short blocking step may already be finished.">
        {data.incidents.length === 0 ? (
          <p className="text-sm text-text-muted">No stalls since the server started.</p>
        ) : (
          <ScrollArea>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Froze for</TableHead>
                  <TableHead>Requests running</TableHead>
                  <TableHead>Jobs running</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.incidents.map((incident) => (
                  <TableRow key={incident.t}>
                    <TableCell className="font-mono text-sm">{clock(incident.t)}</TableCell>
                    <TableCell className={cn('font-mono text-sm font-semibold', slow(incident.stalledMs * 3))}>{ms(incident.stalledMs)}</TableCell>
                    <TableCell className="max-w-md break-all font-mono text-xs">{incident.requests.join(', ') || 'none'}</TableCell>
                    <TableCell className="break-all font-mono text-xs">{incident.jobs.join(', ') || 'none'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </Panel>

      <Panel title="Who is using the server" subtitle="People ranked by the server time their requests took. One person refreshing a heavy page all day can outweigh ten others.">
        {data.people.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing recorded yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Requests</TableHead>
                <TableHead>Total time</TableHead>
                <TableHead>Average in our code</TableHead>
                <TableHead>Average they waited</TableHead>
                <TableHead>Worst</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.people.map((person) => (
                <TableRow key={person.key}>
                  <TableCell className="text-sm">{person.name}</TableCell>
                  <TableCell className="font-mono text-sm">{formatCount(person.count)}</TableCell>
                  <TableCell className="font-mono text-sm font-semibold">{ms(person.totalMs)}</TableCell>
                  <TableCell className={cn('font-mono text-sm', slow(person.avgMs))}>{ms(person.avgMs)}</TableCell>
                  <TableCell className={cn('font-mono text-sm', person.feltAvgMs !== null && slow(person.feltAvgMs))}>{person.feltAvgMs === null ? '—' : ms(person.feltAvgMs)}</TableCell>
                  <TableCell className={cn('font-mono text-sm', slow(person.maxMs))}>{ms(person.maxMs)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Panel title="What people actually wait" subtitle="Measured in each person's browser for every screen's calls. The gap between the wait and our own time is the road there and back, the proxy and the browser's own work: a big gap on one person only points at their connection, on everyone at the VPS or proxy.">
        {data.felt.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing reported yet. Browsers report every 30 seconds while people work.</p>
        ) : (
          <ScrollArea>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Call (as the browser sees it)</TableHead>
                  <TableHead>Times</TableHead>
                  <TableHead>People</TableHead>
                  <TableHead>Most active</TableHead>
                  <TableHead>People waited</TableHead>
                  <TableHead>Our code</TableHead>
                  <TableHead>Everything else</TableHead>
                  <TableHead>Slowest 1 in 20</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.felt.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="max-w-md break-all font-mono text-xs">{row.key}</TableCell>
                    <TableCell className="font-mono text-sm">{formatCount(row.count)}</TableCell>
                    <TableCell className="font-mono text-sm">{row.people}</TableCell>
                    <TableCell className="text-xs text-text-muted">{row.topPeople.map((who) => `${who.name} (${who.count})`).join(', ')}</TableCell>
                    <TableCell className={cn('font-mono text-sm font-semibold', slow(row.avgMs))}>{ms(row.avgMs)}</TableCell>
                    <TableCell className="font-mono text-sm">{row.serverAvgMs === null ? '—' : ms(row.serverAvgMs)}</TableCell>
                    <TableCell className={cn('font-mono text-sm', row.waitAvgMs !== null && slow(row.waitAvgMs * 2))}>{row.waitAvgMs === null ? '—' : ms(row.waitAvgMs)}</TableCell>
                    <TableCell className={cn('font-mono text-sm', slow(row.p95Ms))}>{ms(row.p95Ms)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </Panel>

      <Panel title="Live connections" subtitle="Each open screen keeps a live-update connection to the server. More people means more connections, and every update is sent down each one.">
        <div className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <KpiCard title="Open connections" value={formatCount(connections.total)} subtitle="on this server" />
          <KpiCard title="People connected" value={formatCount(connections.people)} subtitle="distinct users" />
        </div>
        {connections.byTopic.length === 0 ? (
          <p className="text-sm text-text-muted">No one is connected.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Live topic</TableHead>
                <TableHead>Listening</TableHead>
                <TableHead>Updates sent (last hour)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {connections.byTopic.map((row) => (
                <TableRow key={row.topic}>
                  <TableCell className="font-mono text-xs">{row.topic}</TableCell>
                  <TableCell className="font-mono text-sm">{formatCount(row.connections)}</TableCell>
                  <TableCell className="font-mono text-sm">{formatCount(row.sentLastHour)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Database" subtitle="Connections the database is holding open for us.">
          {db ? (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <KpiCard title="Connections" value={`${db.total} / ${db.maxConnections}`} subtitle={`${db.active} running a query`} className={db.total >= db.maxConnections * 0.8 ? 'border-danger-200 bg-danger-50' : undefined} />
                <KpiCard title="Waiting on a lock" value={db.waitingOnLock} subtitle={`${db.idleInTransaction} open but idle`} className={db.waitingOnLock > 0 ? 'border-warning-200 bg-warning-50' : undefined} />
              </div>
              {db.longest ? (
                <div>
                  <div className="text-text-muted">Longest query running now: <b className="text-text-primary">{db.longest.seconds} s</b></div>
                  <code className="mt-1 block break-all rounded bg-secondary-100 p-2 text-xs">{db.longest.query}</code>
                </div>
              ) : (
                <p className="text-text-muted">No query is running at this moment.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-muted">The database would not tell us (its user may not be allowed to see other connections).</p>
          )}
        </Panel>

        <Panel title="Redis" subtitle="Every request checks the login session in Redis, so a slow Redis slows everything.">
          {redis ? (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <KpiCard title="Answer time" value={`${redis.pingMs} ms`} subtitle="one PING" className={redis.pingMs >= 20 ? 'border-warning-200 bg-warning-50' : undefined} />
                <KpiCard title="Per second" value={formatCount(redis.opsPerSec)} subtitle="operations" />
                <KpiCard title="From memory" value={redis.hitRate === null ? '—' : `${redis.hitRate}%`} subtitle={`${formatCount(redis.usedMb)} MB used`} />
              </div>
              <div className="text-text-muted">Slowest recent commands</div>
              {redis.slow.length === 0 ? (
                <p className="text-text-muted">None recorded.</p>
              ) : (
                <ul className="space-y-1">
                  {redis.slow.map((entry) => (
                    <li key={`${entry.at}-${entry.command}`} className="flex justify-between font-mono text-xs">
                      <span>{entry.command}</span>
                      <span className={slow(entry.ms * 10)}>{entry.ms} ms · {clock(entry.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-muted">Redis did not answer.</p>
          )}
        </Panel>
      </div>

      <Panel title="The VPS itself" subtitle="The whole machine, not just our app. If these are bad, the code can look slow when it is not.">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiCard title="Machine CPU" value={`${host.cpuPct}%`} subtitle={`${host.cpuCores} core(s)${host.load1 === null ? '' : `, load ${host.load1}`}`} className={host.cpuPct >= 90 ? 'border-warning-200 bg-warning-50' : undefined} />
          <KpiCard title="Stolen by host" value={host.stealPct === null ? 'n/a' : `${host.stealPct}%`} subtitle="CPU taken by other guests" className={(host.stealPct ?? 0) >= 10 ? 'border-danger-200 bg-danger-50' : undefined} />
          <KpiCard title="Memory used" value={`${host.memUsedPct}%`} subtitle="of the machine" className={host.memUsedPct >= 90 ? 'border-warning-200 bg-warning-50' : undefined} />
          <KpiCard title="Disk used" value={host.diskUsedPct === null ? 'n/a' : `${host.diskUsedPct}%`} subtitle="where the app runs" className={(host.diskUsedPct ?? 0) >= 90 ? 'border-warning-200 bg-warning-50' : undefined} />
          <KpiCard title="Up for" value={`${host.uptimeHours} h`} subtitle="since the machine started" />
        </div>
        <SeriesChart data={machine} lines={[{ key: 'Machine CPU %', label: 'Machine CPU %', color: ChartPalette.primary }, { key: 'Stolen %', label: 'Stolen %', color: ChartPalette.danger }, { key: 'Memory %', label: 'Memory %', color: ChartPalette.warning }]} unit="%" label="Machine CPU, stolen CPU and memory over time" height={150} />
      </Panel>

      <p className="px-1 text-xs text-text-muted">{data.note}</p>
    </div>
  )
}
