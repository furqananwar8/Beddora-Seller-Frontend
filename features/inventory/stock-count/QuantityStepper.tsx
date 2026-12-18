'use client'

import React from 'react'
import { Button } from '@/design-system/buttons'
import { Input } from '@/design-system/inputs'

interface QuantityStepperProps {
  id: string
  /** Signed change in units: negative removes stock, positive adds it. */
  value: number
  onChange: (value: number) => void
}

/** A whole-number input with decrement and increment buttons. */
export const QuantityStepper: React.FC<QuantityStepperProps> = ({ id, value, onChange }) => {
  const safe = Number.isFinite(value) ? value : 0
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" aria-label="Decrease by one" onClick={() => onChange(safe - 1)}>
        −
      </Button>
      <Input id={id} type="number" step={1} className="text-center" value={Number.isFinite(value) ? value : ''} onChange={(event) => onChange(event.target.valueAsNumber)} />
      <Button type="button" variant="outline" aria-label="Increase by one" onClick={() => onChange(safe + 1)}>
        +
      </Button>
    </div>
  )
}
