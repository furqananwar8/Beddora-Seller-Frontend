'use client'

import React, { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { BacklogHistoryModal } from './BacklogHistoryModal'

/** Opens the backlog history. Removing the backlog means removing this folder and its button. */
export const BacklogHistoryButton: React.FC = () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        Backlog History
      </Button>
      {/* Mounted while open, so it starts unfiltered each time */}
      {open && <BacklogHistoryModal isOpen onClose={() => setOpen(false)} />}
    </>
  )
}
