'use client'

import { SkuLink } from '@/components/sku-link/SkuLink'
import React from 'react'
import { MarketplaceFlag } from '@/components/marketplace-flag/MarketPlaceFlag'
import { Badge, type BadgeProps } from '@/design-system/badges'
import { Spinner } from '@/design-system/loaders'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { Tooltip } from '@/design-system/tooltips'
import { cn } from '@/utils/cn'
import type { ChannelStockChannel, ChannelStockRow } from '@/services/api/channelStock.api'

const HEAD = 'text-center align-middle'
const CELL = 'text-center align-middle'
const COLUMNS = 8

/** Channel-fulfilled stock (FBA, WFS) vs stock the seller ships. */
const FULFILLMENT_VARIANT: Record<string, BadgeProps['variant']> = { FBA: 'secondary', WFS: 'secondary', SELLER: 'success' }

/** A figure the channel doesn't report shows as a dash. */
const Figure: React.FC<{ value: number | null }> = ({ value }) =>
  value === null ? <span className="text-text-muted">–</span> : <>{value.toLocaleString()}</>

interface ChannelStockTableProps {
  rows: ChannelStockRow[]
  /** Every channel: a row's reference label and fulfillment name come from its own channel. */
  channels: ChannelStockChannel[]
  isLoading: boolean
  isError: boolean
}

export const ChannelStockTable: React.FC<ChannelStockTableProps> = ({ rows, channels, isLoading, isError }) => {
  const channelOf = (row: ChannelStockRow) => channels.find((channel) => channel.id === row.channel)
  const fulfillmentName = (row: ChannelStockRow) => channelOf(row)?.fulfillments.find((option) => option.id === row.fulfillment)?.name ?? row.fulfillment

  const message = (content: React.ReactNode) => (
    <TableRow>
      <TableCell colSpan={COLUMNS}>{content}</TableCell>
    </TableRow>
  )

  return (
    <Table className="min-w-full" wrapperClassName="overflow-visible">
      <TableHeader className="sticky top-0 z-10 bg-surface shadow-sm">
        <TableRow>
          <TableHead className={cn(HEAD, 'min-w-[260px] text-left')}>Product</TableHead>
          <TableHead className={HEAD}>Channel</TableHead>
          <TableHead className={HEAD}>Fulfillment</TableHead>
          <TableHead className={HEAD}>Available</TableHead>
          <TableHead className={HEAD}>Reserved</TableHead>
          <TableHead className={HEAD}>Inbound</TableHead>
          <TableHead className={HEAD}>Unsellable</TableHead>
          <TableHead className={HEAD}>On hand</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading
          ? message(
              <div className="flex justify-center py-12">
                <Spinner />
              </div>
            )
          : isError
            ? message(<div className="py-12 text-center font-medium text-danger-600">Couldn&apos;t load channel inventory.</div>)
            : rows.length === 0
              ? message(
                  <div className="py-12 text-center">
                    <div className="font-medium text-text-primary">No SKUs match these filters</div>
                    <div className="text-sm text-text-muted">Change the search or the filters and apply them again.</div>
                  </div>
                )
              : rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="align-middle">
                      <div className="flex items-center gap-3">
                        {row.marketplace && (
                          <span title={row.marketplace}>
                            <MarketplaceFlag marketplace={row.marketplace} />
                          </span>
                        )}
                        <Tooltip content={row.productName ?? 'No product name synced yet'} side="bottom" align="start" multiline className="min-w-0">
                          <div className="min-w-0 cursor-default">
                            <div className="truncate text-sm font-medium"><SkuLink sku={row.sku} /></div>
                            {row.reference && (
                              <div className="truncate text-xs text-text-primary">
                                {channelOf(row)?.referenceLabel && <span className="font-medium">{channelOf(row)?.referenceLabel}: </span>}
                                <span className="font-mono">{row.reference}</span>
                              </div>
                            )}
                          </div>
                        </Tooltip>
                      </div>
                    </TableCell>
                    <TableCell className={CELL}>{channelOf(row)?.name ?? row.channel}</TableCell>
                    <TableCell className={CELL}>
                      {row.fulfillment ? (
                        <Badge size="sm" variant={FULFILLMENT_VARIANT[row.fulfillment] ?? 'secondary'} className="uppercase">
                          {fulfillmentName(row)}
                        </Badge>
                      ) : (
                        <span className="text-text-muted">–</span>
                      )}
                    </TableCell>
                    <TableCell className={cn(CELL, 'font-medium', row.available === 0 && 'text-danger-600')}>{row.available.toLocaleString()}</TableCell>
                    <TableCell className={CELL}><Figure value={row.reserved} /></TableCell>
                    <TableCell className={CELL}><Figure value={row.inbound} /></TableCell>
                    <TableCell className={CELL}><Figure value={row.unsellable} /></TableCell>
                    <TableCell className={CELL}><Figure value={row.onHand} /></TableCell>
                  </TableRow>
                ))}
      </TableBody>
    </Table>
  )
}
