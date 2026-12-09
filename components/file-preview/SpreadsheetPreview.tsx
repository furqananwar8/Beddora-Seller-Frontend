'use client'

import React, { useEffect, useRef, useState } from 'react'

const SHEET_MIMES = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
const SHEET_EXTENSION = /\.(xlsx|xls)$/i

export const isSpreadsheet = (name: string, mimeType: string) => SHEET_MIMES.includes(mimeType) || SHEET_EXTENSION.test(name)

/** Excel-style view of a workbook (from an object URL): every sheet, scrolling both ways, cell formatting kept. */
export const SpreadsheetPreview: React.FC<{ url: string }> = ({ url }) => {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let viewer: { preview: (src: string) => Promise<unknown>; destroy: () => void } | null = null
    setFailed(false)
    // Loaded on demand: the viewer and its styles are only needed once a sheet is opened
    Promise.all([import('@js-preview/excel'), import('@js-preview/excel/lib/index.css')])
      .then(async ([{ default: jsPreviewExcel }]) => {
        if (cancelled || !container.current) return
        viewer = jsPreviewExcel.init(container.current, { minColLength: 12, minRowLength: 30, showContextmenu: false })
        await viewer.preview(url)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      viewer?.destroy()
    }
  }, [url])

  if (failed) return <p className="px-4 text-center text-sm text-danger-600">Could not read the spreadsheet.</p>
  return <div ref={container} className="h-full w-full self-stretch overflow-hidden bg-surface" />
}
