'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { useGetPoImportCurrentQuery } from '@/services/api/procurement.api'
import { PoImportModal } from './PoImportModal'

/** Opens the Excel import. While one is running the label shows how far it is, so it is findable after leaving and coming back. */
export const PoImportButton: React.FC = () => {
  const [open, setOpen] = useState(false)
  const { data: current } = useGetPoImportCurrentQuery()

  return (
    <>
      {/* Fixed width and equal-width digits, so the changing percentage never resizes the button */}
      <Button type="button" size="sm" variant="outline" className="w-36 tabular-nums" onClick={() => setOpen(true)}>
        {current?.active ? `Importing… ${current.percent}%` : 'Import POs'}
      </Button>
      <PoImportModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  )
}
