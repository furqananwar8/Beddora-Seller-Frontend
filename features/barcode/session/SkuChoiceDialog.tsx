'use client'

import { useState } from 'react'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import type { ScanSessionLine } from '@/services/api/barcode.api'
import type { ChoiceGroup } from './scanSession'

interface Props {
  open: boolean
  groups: ChoiceGroup[]
  busy: boolean
  /** The picked line of every group. */
  onConfirm: (picks: ScanSessionLine[]) => void
}

/** A channel SKU mapped to several internal SKUs: which one is being scanned now? Asked each time the scan screen opens. */
export function SkuChoiceDialog({ open, groups, busy, onConfirm }: Props) {
  // Starts on the SKU picked last time, so carrying on with it is one click
  const [picked, setPicked] = useState<Record<string, number>>({})
  const pickOf = (group: ChoiceGroup) => picked[group.channelSku] ?? group.lines.find((l) => l.selected)?.inventoryItemId
  const ready = groups.every((g) => pickOf(g) !== undefined)

  return (
    <Modal isOpen={open} onClose={() => undefined} title="Which SKU are you scanning?" size="md">
      <p className="mb-4 text-sm text-text-secondary">These channel SKUs are mapped to more than one internal SKU. Pick the one you are scanning; the order will show it once scanning is closed.</p>
      <div className="space-y-5">
        {groups.map((group) => (
          <fieldset key={group.channelSku}>
            <legend className="mb-2 font-mono text-xs font-semibold text-text-primary">{group.channelSku}</legend>
            <div className="space-y-2">
              {group.lines.map((line) => (
                <label key={line.inventoryItemId} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 hover:bg-secondary-50">
                  <input type="radio" name={group.channelSku} checked={pickOf(group) === line.inventoryItemId} onChange={() => setPicked((p) => ({ ...p, [group.channelSku]: line.inventoryItemId }))} />
                  <span className="flex-1 font-mono text-sm text-text-primary">{line.sku}</span>
                  <span className="text-xs text-text-muted">
                    {line.scanned} of {line.expected} scanned
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-5 flex justify-end">
        <Button disabled={!ready || busy} onClick={() => onConfirm(groups.map((g) => g.lines.find((l) => l.inventoryItemId === pickOf(g))!))}>
          Start scanning
        </Button>
      </div>
    </Modal>
  )
}
