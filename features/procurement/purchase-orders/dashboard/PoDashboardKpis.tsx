import React from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/design-system/cards'
import { Skeleton } from '@/design-system/loaders'
import { cn } from '@/utils/cn'
import { MoneyLines } from './money'
import { poListHref, type PoListLink } from './poListLink'
import type { PoDashboardData } from './types'

const Tile: React.FC<{ title: string; ready: boolean; tone?: 'warn' | 'bad'; subtitle?: string; link?: PoListLink; children: React.ReactNode }> = ({ title, ready, tone, subtitle, link, children }) => {
  const card = (
  <Card className={cn('h-full', tone === 'warn' && 'border-warning-500', tone === 'bad' && 'border-danger-300 bg-danger-50', link && 'transition-shadow hover:shadow-md')}>
    <CardContent>
      <p className="text-sm text-text-muted">{title}</p>
      {ready ? (
        <>
          <div className="mt-1 text-xl font-bold text-text-primary">{children}</div>
          {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
        </>
      ) : (
        <div className="mt-2 space-y-2" aria-busy="true">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-3 w-full" />
        </div>
      )}
    </CardContent>
  </Card>
  )
  return link && ready ? (
    <Link target="_blank" rel="noopener noreferrer" href={poListHref(link)} className="block h-full">
      {card}
    </Link>
  ) : (
    card
  )
}

const countBy = (byCurrency: Record<string, number>) =>
  ['CAD', 'USD']
    .filter((currency) => byCurrency[currency])
    .map((currency) => `${byCurrency[currency]} ${currency}`)
    .join(' · ')

export const PoDashboardKpis: React.FC<{ data: PoDashboardData }> = ({ data }) => {
  const kpis = data.kpis
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      <Tile title="Pending approval" ready={!!kpis} link={{ statuses: ['PENDING_APPROVAL'] }} tone={kpis && kpis.pending.count > 0 ? 'warn' : undefined} subtitle={kpis && (kpis.pending.count > 0 ? `oldest waiting ${kpis.pending.oldestDays} days` : 'nothing waiting')}>
        {kpis?.pending.count}
      </Tile>
      <Tile title="POs approved" ready={!!kpis} subtitle={kpis && countBy(kpis.approved.byCurrency)}>
        {kpis?.approved.count}
      </Tile>
      <Tile title="Value approved" ready={!!kpis} subtitle={kpis && `${kpis.approved.count} POs`}>
        {kpis && <MoneyLines money={kpis.value} />}
      </Tile>
      <Tile title="Paid" ready={!!kpis}>
        {kpis && <MoneyLines money={kpis.paid} />}
      </Tile>
      <Tile title="Still to pay" ready={!!kpis} link={{ paymentStatuses: ['NONE', 'UNPAID', 'PARTIALLY_PAID'], open: 'OPEN' }} tone={kpis && kpis.toPay.pos > 0 ? 'bad' : undefined} subtitle={kpis && `${kpis.toPay.pos} POs unpaid or partial`}>
        {kpis && <MoneyLines money={kpis.toPay.money} />}
      </Tile>
      <Tile title="ETD overdue" ready={!!kpis} link={{ etdAlerts: ['OVERDUE'] }} tone={kpis && kpis.etdOverdue.count > 0 ? 'bad' : undefined} subtitle={kpis && `${kpis.etdOverdue.notInProduction} not yet in production`}>
        {kpis?.etdOverdue.count}
      </Tile>
    </div>
  )
}
