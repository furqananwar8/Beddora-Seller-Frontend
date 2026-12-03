'use client'

import { useRealtime } from '@/components/realtime/RealtimeProvider'
import { procurementApi, type PoImport } from '@/services/api/procurement.api'
import { useAppDispatch } from '@/store/hooks'
import { addNotification } from '@/store/ui.slice'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** How the import ended, in words for a toast. */
export function poImportOutcome(item: Pick<PoImport, 'status' | 'createdOrders' | 'updatedOrders' | 'skippedOrders' | 'failedOrders' | 'error'>, hint = ''): { message: string; type: 'success' | 'warning' | 'error' } {
  if (item.status === 'FAILED') return { message: item.error ?? 'The purchase order import failed. Upload the file again.', type: 'error' }
  const done = `${item.createdOrders} created, ${item.updatedOrders} updated`
  const left = [item.skippedOrders && `${item.skippedOrders} skipped`, item.failedOrders && `${item.failedOrders} failed`].filter(Boolean).join(', ')
  if (item.failedOrders === 0) return { message: `Purchase order import finished: ${done}${left ? `, ${left}` : ''}.`, type: item.skippedOrders ? 'warning' : 'success' }
  if (item.createdOrders + item.updatedOrders === 0) return { message: `Purchase order import finished, but none of the ${plural(item.failedOrders, 'PO')} could be saved.${hint}`, type: 'error' }
  return { message: `Purchase order import finished: ${done}, ${left}.${hint}`, type: 'warning' }
}

const SEE_WHY = ' Open Import POs on the Purchase orders page to see why.'

/**
 * Follows a background PO import wherever the user is in the app: keeps the progress shown by the import window up to
 * date and toasts the outcome to whoever started it. Rides the realtime stream, so it must be rendered inside `RealtimeProvider`.
 */
export const PoImportEventListener: React.FC = () => {
  const dispatch = useAppDispatch()

  useRealtime('procurement.po-import', (message) => {
    const data = message.data as unknown as Partial<PoImport> & { id: number }
    if (message.type === 'import.finished') dispatch(addNotification(poImportOutcome(data as PoImport, SEE_WHY)))

    // Progress only carries counters: merge them into the cached import. An import this screen has not loaded yet is fetched instead.
    let patched = false
    dispatch(
      procurementApi.util.updateQueryData('getPoImportCurrent', undefined, (draft) => {
        if (draft?.id !== data.id) return
        Object.assign(draft, data)
        patched = true
      })
    )
    if (!patched || data.active === false) dispatch(procurementApi.util.invalidateTags(['ProcurementPoImports']))
  })

  return null
}
