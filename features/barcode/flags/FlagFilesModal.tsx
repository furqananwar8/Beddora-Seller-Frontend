'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Button } from '@/design-system/buttons'
import { FilePreviewDialog } from '@/components/file-preview/FilePreviewDialog'
import { SegmentedToggle } from '@/components/segmented-toggle/SegmentedToggle'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { scanFlagFilePath, useGetScanFlagQuery } from '@/services/api/scanFlags.api'
import { downloadApiFile, fetchApiBlob } from '@/utils/downloadFile'
import { fileSize, flagCode } from './flagMeta'

interface FlagFilesModalProps {
  flagId: number | null
  /** The file shown first; the first one when omitted. */
  initialFileId?: string
  onClose: () => void
}

/** Every file of a flag in one wide preview, one tab per file, with Download for the file on show. */
export const FlagFilesModal: React.FC<FlagFilesModalProps> = ({ flagId, initialFileId, onClose }) => {
  const { failure } = useApiFeedback()
  const { data: flag } = useGetScanFlagQuery(flagId ?? 0, { skip: flagId === null })
  const [fileId, setFileId] = useState<string | undefined>(initialFileId)
  useEffect(() => setFileId(initialFileId), [initialFileId, flagId])

  const files = flag?.files ?? []
  const file = files.find((item) => item.id === fileId) ?? files[0]
  const path = flag && file ? scanFlagFilePath(flag.id, file.id) : ''

  const target = useMemo(
    () => (file ? { name: file.originalName, mimeType: file.mimeType, sizeBytes: file.sizeBytes, load: () => fetchApiBlob(path, file.mimeType) } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [file?.id, flag?.id]
  )

  return (
    <FilePreviewDialog
      size="2xl"
      target={flagId === null ? null : target}
      onClose={onClose}
      caption={file ? `${flagCode(flagId ?? 0)} · ${fileSize(file.sizeBytes)} · file ${files.indexOf(file) + 1} of ${files.length}` : undefined}
      header={
        files.length > 1 && file ? (
          <div className="max-w-full overflow-x-auto">
            <SegmentedToggle ariaLabel="Flag files" value={file.id} onChange={setFileId} options={files.map((item, index) => ({ value: item.id, label: `${index + 1}. ${item.originalName.length > 24 ? `${item.originalName.slice(0, 21)}…` : item.originalName}` }))} />
          </div>
        ) : undefined
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => file && void downloadApiFile(path, file.originalName).catch((error) => failure(error, 'Could not download the file'))}>
            Download
          </Button>
          <Button type="button" variant="primary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    />
  )
}
