'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { MARKETPLACES, marketplaceCode } from '@/utils/marketplaces'
import { formatAmount, formatMoney } from '../format'
import type { ManagerInfo } from './usePmDashboard'

export interface MarketplaceSales {
  marketplace: string
  salesUsd: number
}

const nameOf = (marketplace: string) => MARKETPLACES.find((item) => item.code === marketplaceCode(marketplace))?.name ?? marketplace

/** A link-style button under a figure that opens the detail behind it. */
export const DetailLink: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="mt-0.5 block w-full text-center text-[11px] font-medium text-primary-600 hover:underline">
    {children}
  </button>
)

/** One manager's (or the whole team's) sales split by marketplace: amount and share of the total, largest first. */
export const SalesByMarketplaceModal: React.FC<{ title: string; parts: MarketplaceSales[]; currency: string; onClose: () => void }> = ({ title, parts, currency, onClose }) => {
  const total = parts.reduce((sum, part) => sum + part.salesUsd, 0)
  const sorted = [...parts].sort((a, b) => b.salesUsd - a.salesUsd)
  return (
    <Modal isOpen onClose={onClose} title={title} size="sm">
      <ul className="divide-y divide-border">
        {sorted.map((part) => {
          const share = total > 0 ? (part.salesUsd / total) * 100 : 0
          return (
            <li key={part.marketplace} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-text-primary">{nameOf(part.marketplace)} <span className="text-xs font-normal text-text-muted">{marketplaceCode(part.marketplace)}</span></span>
                <span className="text-sm font-semibold tabular-nums text-text-primary">{formatMoney(part.salesUsd, currency)}</span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-1.5 flex-1 rounded-full bg-secondary-100"><div className="h-full rounded-full bg-primary-600" style={{ width: `${share}%` }} /></div>
                <span className="w-12 text-right text-xs tabular-nums text-text-muted">{share.toFixed(1)}%</span>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="flex items-baseline justify-between border-t border-border pt-3 text-sm font-semibold text-text-primary">
        <span>Total ({currency})</span>
        <span className="tabular-nums">{formatMoney(total, currency)}</span>
      </div>
      <div className="mt-5 flex justify-end"><Button type="button" variant="outline" onClick={onClose}>Close</Button></div>
    </Modal>
  )
}

/** A small dot in the manager's colour (the one on the Sales share chart). */
export const ManagerDot: React.FC<{ color: string }> = ({ color }) => <span className="ds-circle h-2.5 w-2.5 shrink-0" style={{ background: color }} aria-hidden />

/** A manager on one product, with the sales of that product that come from the SKUs they manage. */
export interface ProductManager extends ManagerInfo {
  salesUsd: number
}

export const ManagerList: React.FC<{ people: ProductManager[]; subject: string; currency: string; limit?: number }> = ({ people, subject, currency, limit = 2 }) => {
  const [open, setOpen] = useState(false)
  if (people.length === 0) return <>—</>
  const shown = people.length > limit ? people.slice(0, limit) : people
  const total = people.reduce((sum, person) => sum + person.salesUsd, 0)
  return (
    <>
      <ul className="inline-block space-y-1 text-left">
        {shown.map((person) => (
          <li key={person.name} className="flex items-center gap-2 whitespace-nowrap">
            <ManagerDot color={person.color} />
            {person.name}
          </li>
        ))}
      </ul>
      {people.length > limit && <DetailLink onClick={() => setOpen(true)}>+{people.length - limit} more</DetailLink>}
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Product managers" size="sm">
          <p className="-mt-1 mb-4 text-sm text-text-muted">
            <span className="font-medium text-text-primary">{people.length} managers</span> look after <span className="break-all font-mono text-xs">{subject}</span>
          </p>
          {/* One bar for the whole product: each manager's colour, as wide as their portion */}
          <div className="mb-4 flex h-3 overflow-hidden rounded-full" role="img" aria-label="Portion of this product's sales by manager">
            {people.map((person) => <div key={person.name} style={{ width: `${total > 0 ? (person.salesUsd / total) * 100 : 0}%`, background: person.color }} />)}
          </div>
          <ul className="divide-y divide-border">
            {people.map((person) => (
              <li key={person.name} className="flex items-center gap-2 py-2.5">
                <ManagerDot color={person.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text-primary">{person.name}</span>
                  <span className="block text-xs text-text-muted">{formatAmount(person.skus)} SKUs managed</span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-semibold tabular-nums text-text-primary">{formatMoney(person.salesUsd, currency)}</span>
                  <span className="block text-xs tabular-nums text-text-muted">{(total > 0 ? (person.salesUsd / total) * 100 : 0).toFixed(1)}%</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Close</Button></div>
        </Modal>
      )}
    </>
  )
}
