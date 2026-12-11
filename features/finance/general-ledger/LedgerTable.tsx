'use client'

import React from 'react'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/design-system/tables'
import type { CurrencyLedger } from '@/services/api/finance.api'
import { cn } from '@/utils/cn'
import { formatDay, formatMoney } from '../shared/format'

const AMOUNT = 'whitespace-nowrap text-right tabular-nums'
const HEAD = 'bg-primary-600 text-white'
const FOOT = 'bg-secondary-100 font-semibold text-text-primary'

/** Positive is owed to the supplier (Cr); negative means we have overpaid (Dr). */
export const formatBalance = (value: number): string => `${formatMoney(Math.abs(value))}${value === 0 ? '' : value > 0 ? ' Cr' : ' Dr'}`

const money = (value: number) => (value ? formatMoney(value) : '')

/** One currency's account: opening balance, then each purchase (credit) and payment (debit) with the running balance. */
export const LedgerTable: React.FC<{ ledger: CurrencyLedger; from?: string }> = ({ ledger, from }) => (
  <div className="overflow-hidden rounded-lg border border-border shadow-sm">
    <div className="border-b border-border bg-surface px-4 py-2 text-sm font-semibold text-text-primary">{ledger.currency}</div>
    <Table className="min-w-full" wrapperClassName="overflow-x-auto">
      <TableHeader>
        <TableRow>
          <TableHead className={HEAD}>Date</TableHead>
          <TableHead className={HEAD}>Voucher / Ref</TableHead>
          <TableHead className={HEAD}>Detail</TableHead>
          <TableHead className={cn(HEAD, 'text-right')}>Debit</TableHead>
          <TableHead className={cn(HEAD, 'text-right')}>Credit</TableHead>
          <TableHead className={cn(HEAD, 'text-right')}>Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell className="whitespace-nowrap">{from ? formatDay(from) : ''}</TableCell>
          <TableCell>Opening</TableCell>
          <TableCell>Opening balance</TableCell>
          <TableCell className={AMOUNT} />
          <TableCell className={AMOUNT} />
          <TableCell className={cn(AMOUNT, 'font-medium')}>{formatBalance(ledger.opening)}</TableCell>
        </TableRow>
        {ledger.lines.map((line, index) => (
          <TableRow key={index}>
            <TableCell className="whitespace-nowrap">{formatDay(line.date)}</TableCell>
            <TableCell>{line.voucher}</TableCell>
            <TableCell>{line.detail}</TableCell>
            <TableCell className={AMOUNT}>{money(line.debit)}</TableCell>
            <TableCell className={AMOUNT}>{money(line.credit)}</TableCell>
            <TableCell className={cn(AMOUNT, 'font-medium')}>{formatBalance(line.balance)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={3} className={FOOT}>
            Total
          </TableCell>
          <TableCell className={cn(AMOUNT, FOOT)}>{formatMoney(ledger.totalDebit)}</TableCell>
          <TableCell className={cn(AMOUNT, FOOT)}>{formatMoney(ledger.totalCredit)}</TableCell>
          <TableCell className={cn(AMOUNT, FOOT)}>{formatBalance(ledger.closing)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  </div>
)
