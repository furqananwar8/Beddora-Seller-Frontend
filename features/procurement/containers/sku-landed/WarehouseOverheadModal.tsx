'use client'

import React, { useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { currentMonth, MonthPicker, monthLabel } from '@/components/month-picker/MonthPicker'
import { Button } from '@/design-system/buttons'
import { Spinner } from '@/design-system/loaders'
import { Modal } from '@/design-system/modals'
import { formatCurrencyAmount } from '@/features/finance/shared/format'
import { useApiFeedback } from '@/hooks/useApiFeedback'
import { useGetSkuLandedOpexQuery, useSetWarehouseOverheadMutation } from '@/services/api/procurement.api'

/** The month's amounts a person can edit here; each is saved on its own. */
type AmountField = 'amount' | 'awdCost' | 'floorLoadedCost'
const FIELD_LABEL: Record<AmountField, string> = { amount: 'Warehouse overhead', awdCost: 'AWD cost', floorLoadedCost: 'Floor loaded cost' }

const Line: React.FC<{ label: string; note?: string; children: React.ReactNode; strong?: boolean }> = ({ label, note, children, strong }) => (
  <div className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
    <div>
      <p className={strong ? 'font-semibold text-text-primary' : 'text-text-primary'}>{label}</p>
      {note && <p className="text-xs text-text-muted">{note}</p>}
    </div>
    <div className={strong ? 'whitespace-nowrap font-semibold tabular-nums text-text-primary' : 'whitespace-nowrap tabular-nums text-text-primary'}>{children}</div>
  </div>
)

/** Warehouse overhead typed per month (a month left alone keeps the last one typed), next to that month's 3PL payments: together, opex. */
export const WarehouseOverheadModal: React.FC<{ open: boolean; onClose: () => void; canEdit: boolean }> = ({ open, onClose, canEdit }) => {
  const thisMonth = currentMonth()
  const [month, setMonth] = useState(thisMonth)
  const [confirming, setConfirming] = useState<AmountField | null>(null)
  const [editing, setEditing] = useState<{ field: AmountField; value: string } | null>(null)
  const { data, isFetching } = useGetSkuLandedOpexQuery(month, { skip: !open })
  const [setOverhead, { isLoading: saving }] = useSetWarehouseOverheadMutation()
  const { success, failure } = useApiFeedback()

  const pick = (next: string) => {
    setMonth(next)
    setEditing(null)
  }
  const save = async () => {
    if (!editing) return
    try {
      await setOverhead({ month, [editing.field]: Number(editing.value) }).unwrap()
      success(`${FIELD_LABEL[editing.field]} for ${monthLabel(month)} saved`)
      setEditing(null)
    } catch (error) {
      failure(error, `Could not save the ${FIELD_LABEL[editing.field].toLowerCase()}`)
    }
  }
  const valid = editing !== null && editing.value.trim() !== '' && Number(editing.value) >= 0

  /** One editable amount: its figure with an Edit button, or the input with Cancel / Save. */
  const amountLine = (field: AmountField, current: number, note: string) => (
    <Line label={`${FIELD_LABEL[field]} · ${monthLabel(month)}`} note={note}>
      {editing?.field !== field ? (
        <div className="flex items-center gap-2">
          {formatCurrencyAmount(data!.currency, current)}
          {canEdit && (
            <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(field)}>
              Edit
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            step="0.01"
            autoFocus
            value={editing.value}
            onChange={(event) => setEditing({ field, value: event.target.value })}
            aria-label={`${FIELD_LABEL[field]} amount`}
            className="ds-input ds-input-default w-32 rounded-lg text-right"
          />
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={() => void save()} isLoading={saving} disabled={!valid}>
            Save
          </Button>
        </div>
      )}
    </Line>
  )

  return (
    <Modal isOpen={open} onClose={onClose} title="Warehouse overhead" size="lg" closeOnEscape={!saving}>
      <div className="flex flex-col gap-4">
        <MonthPicker value={month} onChange={pick} max={thisMonth} />

        {!data ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : (
          <div className={isFetching ? 'opacity-70 transition-opacity' : undefined}>
            <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {amountLine('amount', data.overhead.amount, data.overhead.edited ? 'Entered for this month' : 'Carried from the last month entered')}
              <Line label="3PL payments" note={`${data.thirdParty.payments} approved payment${data.thirdParty.payments === 1 ? '' : 's'} booked to the mapped 3PL expenses`}>
                {formatCurrencyAmount(data.currency, data.thirdParty.amount)}
              </Line>
              <Line label="Opex" strong>
                {formatCurrencyAmount(data.currency, data.total)}
              </Line>
              {amountLine('awdCost', data.overhead.awdCost, `USA · spread over the ${data.routes.AWD.cbm} CBM delivered to AWD this month, kept out of opex`)}
              {amountLine('floorLoadedCost', data.overhead.floorLoadedCost, `USA · spread over the ${data.routes.FLOOR_LOADED.cbm} CBM floor loaded this month, kept out of opex`)}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirming !== null}
        title={`Edit ${confirming ? FIELD_LABEL[confirming].toLowerCase() : ''}?`}
        confirmLabel="Edit"
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) setEditing({ field: confirming, value: String(data?.overhead[confirming] ?? '') })
          setConfirming(null)
        }}
      >
        The {confirming ? FIELD_LABEL[confirming].toLowerCase() : 'amount'} for {monthLabel(month)} changes the costs worked out from it.{confirming === 'amount' && ' Later months keep it until another is entered, and opex rates count a month once it has ended.'}
      </ConfirmDialog>
    </Modal>
  )
}
