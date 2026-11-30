import { useCallback } from 'react'
import { useReportExport } from '@/hooks/useReportExport'

/**
 * Downloads a packaging list's PDF. It is built on the server's export worker; a toast says it is being prepared,
 * and the file downloads by itself once the server announces it (as every export does). One at a time.
 */
export function usePackagingListPdfDownload() {
  const { start, isExporting } = useReportExport('packaging-list-pdf', { noun: 'PDF' })
  const download = useCallback((packagingListId: number) => void start('pdf', { packagingListId }), [start])
  return { download, isExporting }
}
