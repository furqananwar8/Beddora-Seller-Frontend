'use client'

import React from 'react'
import { fileSize } from './flagMeta'
import type { FlagUpload } from './useFlagUploads'

const LABEL: Record<FlagUpload['state'], string> = { sending: 'Uploading', queued: 'Saved, waiting for storage', storing: 'Storing', done: 'Uploaded', failed: 'Failed' }

/** One row per file: its own bar with the percentage the server reports, a tick when stored, the reason and a retry when it failed. */
export const UploadList: React.FC<{ uploads: FlagUpload[]; onRetry: (key: string) => void; onDismiss: (key: string) => void }> = ({ uploads, onRetry, onDismiss }) => {
  if (uploads.length === 0) return null
  return (
    <ul className="space-y-1.5" aria-label="Files being uploaded">
      {uploads.map((item) => {
        const going = item.state === 'sending' || item.state === 'queued' || item.state === 'storing'
        return (
          <li key={item.key} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-semibold text-text-primary">{item.name}</span>
              <span className="flex flex-none items-center gap-2 text-text-muted">
                {fileSize(item.size)} ·{' '}
                <span className={item.state === 'done' ? 'text-success-700' : item.state === 'failed' ? 'text-danger-600' : undefined}>
                  {LABEL[item.state]}
                  {item.state !== 'failed' ? ` ${item.percent}%` : ''}
                </span>
                {item.state === 'failed' && (
                  <button type="button" onClick={() => onRetry(item.key)} className="font-semibold text-primary-600 hover:underline">
                    Try again
                  </button>
                )}
                <button type="button" onClick={() => onDismiss(item.key)} aria-label={going ? `Cancel ${item.name}` : `Remove ${item.name} from the list`} title={going ? 'Cancel this upload' : 'Remove from the list'} className="hover:text-text-primary">
                  ✕
                </button>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary-100" role="progressbar" aria-label={`${item.name} upload`} aria-valuenow={item.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full transition-all ${item.state === 'failed' ? 'bg-danger-500' : item.state === 'done' ? 'bg-success-600' : 'bg-primary-600'}`} style={{ width: `${item.state === 'failed' ? Math.max(item.percent, 8) : item.percent}%` }} />
            </div>
            {item.state === 'failed' && item.error && <div className="mt-1 text-danger-600">{item.error}</div>}
          </li>
        )
      })}
    </ul>
  )
}
