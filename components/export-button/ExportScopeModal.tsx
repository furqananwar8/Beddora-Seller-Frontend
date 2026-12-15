'use client'

import React, { useState } from 'react'
import { fieldClass } from '@/components/form-field/FormField'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { cn } from '@/utils/cn'
import type { ExportScope } from '@/services/api/exports.api'

/** How the screen's list is paged right now: what "this page" and "all pages" mean. */
export interface ExportPaging {
  page: number
  limit: number
  totalRecords: number
  totalPages: number
}

type Choice = 'current' | 'all' | 'range'

interface ExportScopeModalProps {
  isOpen: boolean
  onClose: () => void
  noun: string
  paging: ExportPaging
  onStart: (scope: ExportScope) => void
}

const rowsOn = (paging: ExportPaging, from: number, to: number) => Math.max(0, Math.min(paging.totalRecords, to * paging.limit) - (from - 1) * paging.limit)

/** What to export: the page on screen, every page, or a range of pages. Once started, the same modal shows the build's progress. */
export const ExportScopeModal: React.FC<ExportScopeModalProps> = ({ isOpen, onClose, noun, paging, onStart }) => {
  const [choice, setChoice] = useState<Choice>('all')
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(paging.totalPages)
  const valid = choice !== 'range' || (Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from && to <= paging.totalPages)

  const scope = (): ExportScope =>
    choice === 'all' ? { mode: 'all' } : choice === 'current' ? { mode: 'pages', fromPage: paging.page, toPage: paging.page, pageSize: paging.limit } : { mode: 'pages', fromPage: from, toPage: to, pageSize: paging.limit }

  const options: Array<{ key: Choice; label: string; hint: string }> = [
    { key: 'current', label: 'This page', hint: `Page ${paging.page} · ${rowsOn(paging, paging.page, paging.page)} rows` },
    { key: 'all', label: 'All pages', hint: `${paging.totalRecords.toLocaleString('en-CA')} rows over ${paging.totalPages} pages` },
    { key: 'range', label: 'Choose pages', hint: 'From one page to another' },
  ]

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Export to Excel" size="md" closeOnEscape closeOnBackdropClick>
      {(
        <div className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Which rows to export</legend>
            {options.map((option) => {
              const selected = choice === option.key
              return (
                // A selected option has the primary fill, so its text (and the grey hint) turn white
                <label key={option.key} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-3', selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-border')}>
                  <input type="radio" name="export-scope" className="mt-1" checked={selected} onChange={() => setChoice(option.key)} />
                  <span className="flex flex-col">
                    <span className={cn('text-sm font-medium', selected ? 'text-white' : 'text-text-primary')}>{option.label}</span>
                    <span className={cn('text-xs', selected ? 'text-white/80' : 'text-text-muted')}>{option.hint}</span>
                  </span>
                </label>
              )
            })}
          </fieldset>
          {choice === 'range' && (
            <div className="flex items-center gap-2 text-sm">
              <label className="flex items-center gap-2">
                From page
                <input type="number" min={1} max={paging.totalPages} value={from} onChange={(event) => setFrom(Number(event.target.value))} className={`${fieldClass(valid ? undefined : 'invalid')} w-24`} />
              </label>
              <label className="flex items-center gap-2">
                to
                <input type="number" min={1} max={paging.totalPages} value={to} onChange={(event) => setTo(Number(event.target.value))} className={`${fieldClass(valid ? undefined : 'invalid')} w-24`} />
              </label>
              <span className="text-xs text-text-muted">of {paging.totalPages}</span>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" size="sm" disabled={!valid} onClick={() => onStart(scope())}>
              Export
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
