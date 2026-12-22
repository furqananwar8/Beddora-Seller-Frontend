import { format, startOfMonth } from 'date-fns'
import type { DateRangeValue } from '@/components/date-range-picker/DateRangePicker'
import { LIST_DATE_PRESETS } from '@/utils/dateRangeFilter'

const day = (date: Date) => format(date, 'yyyy-MM-dd')

export const thisMonth = (): DateRangeValue => ({ startDate: day(startOfMonth(new Date())), endDate: day(new Date()), presetId: 'thisMonth' })

/** The report always needs a range, so "All time" is not offered. */
export const ORDER_DATE_PRESETS = LIST_DATE_PRESETS.filter((preset) => preset.id !== 'all')

/** The API's order days; a range that is not complete falls back to this month. */
export function orderDays(range: DateRangeValue): { from: string; to: string } {
  const { startDate, endDate } = range.startDate && range.endDate ? range : thisMonth()
  return { from: startDate!, to: endDate! }
}
