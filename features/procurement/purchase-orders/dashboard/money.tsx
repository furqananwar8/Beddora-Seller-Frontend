import React from 'react'
import { cn } from '@/utils/cn'
import type { Money } from './types'

const CURRENCY_ORDER = ['CAD', 'USD']
const PREFIX: Record<string, string> = { CAD: 'CA$', USD: 'US$' }

/** 1,240,000 → "CA$1.24M"; always the currency's own prefix, since CAD and USD never mix. */
export const formatCompactMoney = (amount: number, currency: string): string =>
  `${PREFIX[currency] ?? `${currency} `}${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: amount >= 1_000_000 ? 2 : 1 }).format(amount)}`

/** One line per currency, CAD then USD; a dash when there is nothing. */
export const MoneyLines: React.FC<{ money: Money; className?: string }> = ({ money, className }) => {
  const entries = CURRENCY_ORDER.filter((currency) => (money[currency] ?? 0) !== 0).map((currency) => [currency, money[currency]] as const)
  if (entries.length === 0) return <span className={cn('text-text-muted', className)}>—</span>
  return (
    <span className={cn('flex flex-col leading-tight', className)}>
      {entries.map(([currency, amount]) => (
        <span key={currency} className={currency === 'USD' ? 'text-primary-600' : undefined}>
          {formatCompactMoney(amount, currency)}
        </span>
      ))}
    </span>
  )
}
