'use client'

import React, { useEffect, useState } from 'react'

const SHEET_MIMES = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
const SHEET_EXTENSION = /\.(xlsx|xls)$/i
/** shortcut: only the first rows/columns are drawn, enough to recognise a file; raise if people need to read whole sheets here. */
const MAX_ROWS = 200
const MAX_COLS = 30

export const isSpreadsheet = (name: string, mimeType: string) => SHEET_MIMES.includes(mimeType) || SHEET_EXTENSION.test(name)

type Sheets = Array<{ name: string; rows: string[][] }>

async function readSheets(url: string): Promise<Sheets> {
  const [XLSX, buffer] = await Promise.all([import('xlsx'), fetch(url).then((response) => response.arrayBuffer())])
  const book = XLSX.read(buffer, { type: 'array' })
  return book.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], { header: 1, raw: false, defval: '' }).slice(0, MAX_ROWS).map((row) => row.slice(0, MAX_COLS).map(String)),
  }))
}

/** Draws the sheets of an Excel file (from an object URL) as tables, one tab per sheet. */
export const SpreadsheetPreview: React.FC<{ url: string }> = ({ url }) => {
  const [sheets, setSheets] = useState<Sheets | null>(null)
  const [active, setActive] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setSheets(null)
    setActive(0)
    setFailed(false)
    readSheets(url).then(
      (result) => !cancelled && setSheets(result),
      () => !cancelled && setFailed(true)
    )
    return () => {
      cancelled = true
    }
  }, [url])

  if (failed) return <p className="px-4 text-center text-sm text-danger-600">Could not read the spreadsheet.</p>
  if (!sheets) return null
  const sheet = sheets[active]

  return (
    <div className="flex h-full w-full flex-col self-stretch">
      {sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-surface px-2 pt-2">
          {sheets.map((item, index) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setActive(index)}
              className={`rounded-t px-3 py-1 text-xs ${index === active ? 'bg-secondary-50 font-semibold text-text-primary' : 'text-text-muted hover:text-text-primary'}`}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto bg-surface">
        {sheet && sheet.rows.length > 0 ? (
          <table className="min-w-full border-collapse text-xs">
            <tbody>
              {sheet.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="whitespace-nowrap border border-border px-2 py-1 text-text-primary">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-4 text-center text-sm text-text-muted">This sheet is empty.</p>
        )}
      </div>
    </div>
  )
}
