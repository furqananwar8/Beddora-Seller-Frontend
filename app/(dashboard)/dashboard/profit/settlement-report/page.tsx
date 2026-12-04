'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import { Container } from '@/components/layout'
import { Skeleton, KpiCardSkeleton, TableSkeleton } from '@/design-system/loaders'

// Loading skeleton for profit dashboard
const ProfitDashboardSkeleton = () => (
  <Container size="full">
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="space-y-2">
        <Skeleton width="200px" height="32px" />
        <Skeleton width="300px" height="20px" />
      </div>

      {/* Filters skeleton */}
      <div className="bg-surface-secondary border-b border-border p-6">
        <div className="flex items-center gap-4">
          <Skeleton width="300px" height="40px" />
          <Skeleton width="140px" height="40px" />
          <Skeleton width="140px" height="40px" />
          <Skeleton width="100px" height="40px" />
        </div>
      </div>

      {/* Period cards skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <KpiCardSkeleton key={i} />
        ))}
      </div>

      {/* Table skeleton */}
      <div className="bg-surface border border-border p-6">
        <div className="space-y-4">
          <Skeleton width="150px" height="24px" />
          <TableSkeleton rows={8} columns={6} />
        </div>
      </div>
    </div>
  </Container>
)

import { TIKTOK_SETTLEMENT, WALMART_SETTLEMENT } from '@/features/profit/dashboard/settlementChannels'

// Lazy-load the heavy profit dashboard component
const ProfitSettlementReport = dynamic(
  () => import('@/features/profit/dashboard/ProfitSettlementReport').then((mod) => mod.ProfitSettlementReport),
  {
    ssr: false,
    loading: () => <ProfitDashboardSkeleton />,
  }
)

const ChannelSettlementReport = dynamic(
  () => import('@/features/profit/dashboard/ChannelSettlementReport').then((mod) => mod.ChannelSettlementReport),
  { ssr: false, loading: () => <ProfitDashboardSkeleton /> }
)

// One tab per channel whose settled data the report can show (Temu follows once its settlement data is available)
const CHANNEL_TABS = [
  { id: 'amazon', label: 'Amazon' },
  { id: 'walmart', label: 'Walmart' },
  { id: 'tiktok', label: 'TikTok' },
] as const

type ChannelTab = (typeof CHANNEL_TABS)[number]['id']

export default function ProfitDashboardPage() {
  const [channel, setChannel] = useState<ChannelTab>('amazon')

  return (
    <>
      <div className="flex gap-2 border-b border-border px-6 pt-4">
        {CHANNEL_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setChannel(tab.id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              channel === tab.id
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {channel === 'amazon' ? (
        <ProfitSettlementReport />
      ) : (
        // key: switching channel starts a fresh screen (own filters, cards and currency)
        <ChannelSettlementReport key={channel} config={channel === 'walmart' ? WALMART_SETTLEMENT : TIKTOK_SETTLEMENT} />
      )}
    </>
  )
}

