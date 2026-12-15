'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { useReportExport } from '@/hooks/useReportExport'
import type { ExportReport } from '@/services/api/exports.api'
import { etaSeconds, formatEta } from './ExportProgressPanel'
import { ExportScopeModal, type ExportPaging } from './ExportScopeModal'

interface ExportExcelButtonProps {
  report: ExportReport
  /** The filters the screen's table is showing right now (what its list request sends, without paging). */
  filters: Record<string, unknown>
  /** What the toasts call the file; defaults to "export". */
  noun?: string
  /** How the screen's list is paged (its list response). With more than one page the button asks which rows to export; without it every row is exported. */
  paging?: ExportPaging | null
}

/**
 * "Export Excel" for a list screen. The file is built in the background (queue, worker, SSE) and downloaded the moment it is ready,
 * so the click returns straight away. A paged list first asks which rows: this page, all pages, or a range of pages. A file
 * someone just built for the same filters is handed over without building it again, and one being built right now is shared.
 */
export const ExportExcelButton: React.FC<ExportExcelButtonProps> = ({ report, filters, noun = 'export', paging }) => {
  const { start, isExporting, progress } = useReportExport(report, { noun })
  const [open, setOpen] = useState(false)
  const asksScope = !!paging && paging.totalPages > 1
  const eta = progress ? etaSeconds(progress.percent, progress.startedAt, Date.now()) : null

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isExporting}
        onClick={() => (asksScope ? setOpen(true) : void start('xlsx', filters))}
      >
        {isExporting ? `Exporting ${progress?.percent ?? 0}%${eta !== null ? ` · ${formatEta(eta)}` : ''}` : 'Export Excel'}
      </Button>
      {asksScope && (
        <ExportScopeModal
          key={paging.totalPages}
          isOpen={open}
          onClose={() => setOpen(false)}
          noun={noun}
          paging={paging}
          onStart={(scope) => {
            setOpen(false)
            void start('xlsx', filters, scope)
          }}
        />
      )}
    </>
  )
}
