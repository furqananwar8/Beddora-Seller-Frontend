'use client'

import React from 'react'
import { fileSize } from './flagMeta'
import type { FlagUpload } from './useFlagUploads'

/** One row per file being sent: its own bar, a tick when stored, the reason and a retry when it failed. */
export const UploadList: React.FC<{ uploads: FlagUpload[]; onRetry: (key: string) => void; onDismiss: (key: string) => void }> = ({ uploads, onRetry, onDismiss }) => {
  if (uploads.length === 0) return null
  return (
    <ul className="space-y-1.5" aria-label="Files being uploaded">
      {uploads.map((item) => (
        <li key={item.key} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-semibold text-text-primary">{item.name}</span>
            <span className="flex flex-none items-center gap-2 text-text-muted">
              {fileSize(item.size)} ·{' '}
              {item.state === 'sending' ? `Uploading ${item.percent}%` : item.state === 'done' ? <span className="text-success-700">Uploaded</span> : <span className="text-danger-600">Failed</span>}
              {item.state === 'failed' && (
                <button type="button" onClick={() => onRetry(item.key)} className="font-semibold text-primary-600 hover:underline">
                  Try again
                </button>
              )}
              {item.state !== 'sending' && (
                <button type="button" onClick={() => onDismiss(item.key)} aria-label={`Remove ${item.name} from the list`} className="hover:text-text-primary">
                  ✕
                </button>
              )}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary-100" role="progressbar" aria-valuenow={item.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full transition-all ${item.state === 'failed' ? 'bg-danger-500' : item.state === 'done' ? 'bg-success-600' : 'bg-primary-600'}`} style={{ width: `${item.state === 'failed' ? Math.max(item.percent, 8) : item.percent}%` }} />
          </div>
          {item.state === 'failed' && item.error && <div className="mt-1 text-danger-600">{item.error}</div>}
        </li>
      ))}
    </ul>
  )
}
