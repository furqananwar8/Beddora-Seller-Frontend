'use client'

import React, { useState } from 'react'
import DateRangePicker, { type DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { Button } from '@/design-system/buttons'
import { Modal } from '@/design-system/modals'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { usePullThreePlOrdersMutation } from '@/services/api/threepl.api'

/** Pulls the orders the 3PL shipped in a date range (the schedule only keeps recent ones current). Each page of 500 orders is one call of the monthly quota. */
export const PullOrdersModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [range, setRange] = useState<DateRangeValue>({ startDate: null, endDate: null })
  const [pull, { isLoading }] = usePullThreePlOrdersMutation()
  const { success, failure } = useApiFeedback()

  const submit = async () => {
    if (!range.startDate || !range.endDate) return
    try {
      await pull({ from: range.startDate, to: range.endDate }).unwrap()
      success('Pull queued: the orders appear here as it finishes, and the calls show on Settings > Thrive 3PL stats')
      onClose()
    } catch (error) {
      failure(error, 'The pull could not be started')
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Pull older orders" size="md">
      <div className="space-y-4">
        <p className="text-sm text-text-secondary">Pick the days the orders were shipped, at most a year. Each page of 500 orders uses one call of the monthly 3PL quota, plus one for the token.</p>
        <DateRangePicker value={range} onChange={setRange} maxDate={new Date()} showPresets={false} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!range.startDate || !range.endDate || isLoading}>Pull orders</Button>
        </div>
      </div>
    </Modal>
  )
}
