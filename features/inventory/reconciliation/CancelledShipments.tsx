'use client'

import React, { useState } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import { useGetReconciliationCancelledShipmentsQuery } from '@/services/api/inventoryReconciliation.api'

interface CancelledShipmentsProps {
  /** The order days, marketplaces and channels the screen shows. */
  filters: { from: string; to: string; countries?: string; channels?: string }
  channelLabel: (id: string) => string
}

/** An info button, shown only when cancelled orders still left the warehouse, opening the list of them per channel. */
export const CancelledShipments: React.FC<CancelledShipmentsProps> = ({ filters, channelLabel }) => {
  const [open, setOpen] = useState(false)
  const { currentData: entries = [] } = useGetReconciliationCancelledShipmentsQuery(filters)
  if (!entries.length) return null

  // shortcut: every entry is rendered at once, page it if a range ever holds thousands
  const channels = [...new Set(entries.map((entry) => entry.channel))]
  const label = `${entries.length} cancelled ${entries.length === 1 ? 'line' : 'lines'} still shipped`

  return (
    <>
      <Button type="button" size="sm" variant="outline" aria-label={label} title={label} onClick={() => setOpen(true)}>
        <Info className="h-4 w-4 text-warning-700" aria-hidden />
      </Button>
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Cancelled orders that still shipped" size="2xl" className="max-w-[90rem]">
          <p className="mb-3 text-sm text-text-muted">
            {filters.from} to {filters.to}. These are not in the report&apos;s totals.{' '}
            {channels.map((id) => `${channelLabel(id)}: ${entries.filter((e) => e.channel === id).reduce((sum, e) => sum + e.missing, 0)} units not back`).join(' · ')}
          </p>
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
            <Table className="min-w-full" wrapperClassName="overflow-visible">
              <TableHeader className="sticky top-0 z-10 bg-secondary-50 shadow-sm text-xs uppercase tracking-wide text-text-muted">
                <TableRow>
                  {['Channel', 'Order date', 'Order #', 'Channel SKU', 'Shipped per channel', 'Scanned out', 'Came back', 'Not back'].map((heading) => (
                    <TableHead key={heading} className="whitespace-nowrap px-3 py-2 text-center font-semibold">
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={`${entry.channel}-${entry.market}-${entry.orderId}-${entry.sku}`} className="text-center">
                    <TableCell className="whitespace-nowrap px-3 py-2">{channelLabel(entry.channel)}</TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2">{entry.day}</TableCell>
                    <TableCell className="px-3 py-2 font-mono text-xs">{entry.orderId}</TableCell>
                    <TableCell className="px-3 py-2 font-mono text-xs">{entry.sku}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.channelShipped || '—'}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.scanned || '—'}</TableCell>
                    <TableCell className="px-3 py-2 tabular-nums">{entry.returned}</TableCell>
                    <TableCell className="px-3 py-2 font-semibold tabular-nums">{entry.missing}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Modal>
      )}
    </>
  )
}
