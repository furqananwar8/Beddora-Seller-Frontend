'use client'

import React from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useDiscardManualOrderImportMutation } from '@/services/api/manualOrders.api'

interface DeleteImportDialogProps {
  /** The import to delete; null keeps the dialog closed. */
  item: { id: number; status: string; created: number | null } | null
  onClose: () => void
  onDeleted?: () => void
}

/** Deleting a finished import undoes it: the orders it created leave Shipping > Orders. The server refuses when one already has a label. */
export const DeleteImportDialog: React.FC<DeleteImportDialogProps> = ({ item, onClose, onDeleted }) => {
  const { failure, success } = useApiFeedback()
  const [remove, { isLoading }] = useDiscardManualOrderImportMutation()
  const done = item?.status === 'DONE'

  const confirm = async () => {
    if (!item) return
    try {
      await remove(item.id).unwrap()
      success(done ? 'Import deleted and its orders removed' : 'Import deleted')
      onClose()
      onDeleted?.()
    } catch (error) {
      failure(error, 'Could not delete the import')
    }
  }

  return (
    <ConfirmDialog isOpen={!!item} title={done ? 'Delete import and its orders?' : 'Delete import?'} confirmLabel={done ? 'Delete import and orders' : 'Delete import'} tone="danger" busy={isLoading} onConfirm={confirm} onClose={onClose}>
      {done ? (
        <p>
          The {item?.created ?? 0} orders this import created are removed from Shipping &gt; Orders. This does not work for an order that already has a shipping label: cancel that shipment first. SKUs the import mapped stay mapped.
        </p>
      ) : (
        <p>The files that were read and any mapping are discarded. Nothing was created.</p>
      )}
    </ConfirmDialog>
  )
}
