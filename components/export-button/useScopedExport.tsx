'use client'

import React, { useState } from 'react'
import { useReportExport } from '@/hooks/useReportExport'
import type { ExportReport, ExportScope } from '@/services/api/exports.api'
import { ExportScopeModal, type ExportPaging } from './ExportScopeModal'

interface ScopedExportOptions {
  report: ExportReport
  /** The filters the screen's table is showing right now (what its list request sends, without paging). */
  filters: Record<string, unknown>
  /** What the toasts call the file; defaults to "export". */
  noun?: string
  /** How the screen's list is paged (its list response). With more than one page the export asks which rows; without it every row is exported. */
  paging?: ExportPaging | null
  /** For a list paged in the browser: turns the chosen pages into what the server needs (the rows to export), when the server can't tell which rows a page holds. */
  resolve?: (scope: ExportScope) => { filters: Record<string, unknown>; scope: ExportScope }
}

/**
 * An Excel export that asks which rows first when the list has several pages: `request()` starts it (from a button or a
 * menu item), and `modal` is the question, to render once anywhere on the screen.
 */
export function useScopedExport({ report, filters, noun = 'export', paging, resolve }: ScopedExportOptions) {
  const { start, isExporting, progress } = useReportExport(report, { noun })
  const [open, setOpen] = useState(false)
  const asksScope = !!paging && paging.totalPages > 1
  const run = (scope?: ExportScope) => {
    const resolved = scope && resolve ? resolve(scope) : resolve ? resolve({ mode: 'all' }) : { filters, scope }
    void start('xlsx', resolved.filters, resolved.scope)
  }

  const modal = asksScope ? (
    <ExportScopeModal
      key={paging.totalPages}
      isOpen={open}
      onClose={() => setOpen(false)}
      noun={noun}
      paging={paging}
      onStart={(scope) => {
        setOpen(false)
        run(scope)
      }}
    />
  ) : null

  return { request: () => (asksScope ? setOpen(true) : run()), isExporting, progress, modal }
}
