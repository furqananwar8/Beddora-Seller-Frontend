'use client'

import React, { useState } from 'react'
import { FileDropzone } from '@/components/file-dropzone/FileDropzone'
import { DocumentChips } from '@/features/finance/shared/DocumentChips'
import { FormSection } from '@/features/finance/shared/FormSection'
import type { FinanceDocument } from '@/services/api/finance.api'
import { purchaseOrderDocumentPath, useRemovePurchaseOrderDocumentMutation, type PurchaseOrderDetail } from '@/services/api/procurement.api'
import { useApiFeedback } from '@/hooks/useApiFeedback'

interface PoAttachmentsProps {
  po?: PurchaseOrderDetail
  /** Files chosen but not uploaded yet; the form uploads them once the PO is saved. */
  files: File[]
  onFilesChange: (files: File[]) => void
  readOnly: boolean
  disabled?: boolean
}

/** Files on a PO (contract, supplier quote, ...): saved ones as chips, new ones through the shared dropzone. */
export const PoAttachments: React.FC<PoAttachmentsProps> = ({ po, files, onFilesChange, readOnly, disabled }) => {
  const { success, failure } = useApiFeedback()
  const [removeDocument] = useRemovePurchaseOrderDocumentMutation()
  const [removingId, setRemovingId] = useState<string | null>(null)

  const remove = async (doc: FinanceDocument) => {
    if (!po) return
    setRemovingId(doc.id)
    try {
      await removeDocument({ id: po.id, documentId: doc.id }).unwrap()
      success('Attachment removed')
    } catch (error) {
      failure(error, 'Could not remove the attachment')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <FormSection title="Attachments" note="Optional · uploaded when the PO is saved">
      {po && po.documents.length > 0 && (
        <DocumentChips
          documents={po.documents}
          documentPath={(doc) => purchaseOrderDocumentPath(po.id, doc.id)}
          onRemove={readOnly ? undefined : remove}
          removingId={removingId}
          className="mb-3"
        />
      )}
      {readOnly ? (
        po?.documents.length === 0 && <span className="text-sm text-text-muted">No attachments</span>
      ) : (
        <FileDropzone multiple files={files} onChange={onFilesChange} disabled={disabled} />
      )}
    </FormSection>
  )
}
