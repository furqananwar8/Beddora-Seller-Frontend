'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { FilePreviewDialog, type PreviewTarget } from '@/components/file-preview/FilePreviewDialog'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { cn } from '@/utils/cn'
import { downloadApiFile, fetchApiBlob } from '@/utils/downloadFile'
import { skuChangeFileUrl, type SkuChangeRequest } from '@/services/api/skuChange.api'

/** The files of a request: one tab per file, previewed in place, downloaded one by one or all together. */
export const AttachmentsDialog: React.FC<{ request: SkuChangeRequest | null; onClose: () => void }> = ({ request, onClose }) => {
  const { failure } = useApiFeedback()
  const [index, setIndex] = React.useState(0)
  const files = request?.files ?? []
  const file = files[Math.min(index, Math.max(files.length - 1, 0))]
  const download = (target: typeof file) => downloadApiFile(skuChangeFileUrl(target.id), target.originalName).catch((error) => failure(error, 'Could not download the file'))

  const target: PreviewTarget | null = file ? { name: file.originalName, mimeType: file.mimeType, sizeBytes: file.sizeBytes, load: () => fetchApiBlob(skuChangeFileUrl(file.id), file.mimeType) } : null
  const close = () => {
    setIndex(0)
    onClose()
  }

  return (
    <FilePreviewDialog
      target={request ? target : null}
      onClose={close}
      caption={request ? `Order ${request.orderId} · file ${files.indexOf(file) + 1} of ${files.length}` : undefined}
      header={
        <div className="flex flex-wrap gap-1 border-b border-border px-1">
          {files.map((item, at) => (
            <button key={item.id} type="button" onClick={() => setIndex(at)} className={cn('-mb-px border-b-2 px-3 py-2 text-xs', item === file ? 'border-secondary-900 font-semibold text-text-primary' : 'border-transparent text-text-muted hover:text-text-primary')}>
              {item.originalName}
            </button>
          ))}
        </div>
      }
      footer={
        <>
          {files.length > 1 && (
            <Button variant="outline" onClick={() => files.forEach((item) => void download(item))}>
              Download all
            </Button>
          )}
          {file && (
            <Button variant="outline" onClick={() => void download(file)}>
              Download
            </Button>
          )}
          <Button onClick={close}>Close</Button>
        </>
      }
    />
  )
}
