import type { StatusTone } from '@/components/status-badge/StatusBadge'
import type { ThreePlBudgetState } from '@/services/api/threepl.api'

/** "6 h", "4 h 48 m", "30 m", or "manual only" when a job has no interval. */
export function formatInterval(minutes: number | null): string {
  if (minutes === null) return 'manual only'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours} h` : '', rest ? `${rest} m` : ''].filter(Boolean).join(' ')
}

export const formatClock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** "Today 6:00 PM", "Tomorrow 6:00 AM" or a short date, in the viewer's time zone; a dash when nothing is planned. */
export function formatWhen(iso: string | null): string {
  if (!iso) return '–'
  const date = new Date(iso)
  const days = Math.round((new Date(date.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000)
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (days === 0) return `Today ${time}`
  if (days === 1) return `Tomorrow ${time}`
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`
}

export const STATE_LABEL: Record<ThreePlBudgetState, string> = { NORMAL: 'Normal', WATCH: 'Watch', BLOCKED: 'Chain blocked', HARD_STOP: 'Hard stop' }
export const STATE_TONE: Record<ThreePlBudgetState, StatusTone> = { NORMAL: 'success', WATCH: 'warning', BLOCKED: 'danger', HARD_STOP: 'danger' }

/** One colour per job, in the order the screen lists them (the daily-plan bar and its legend). */
export const JOB_COLORS = ['bg-secondary-900', 'bg-blue-600', 'bg-amber-500', 'bg-emerald-600', 'bg-violet-600']

/** A run's last status, as a tone and a short label for the table. */
export function lastRunBadge(status: string | null, calls: number | null): { label: string; tone: StatusTone } {
  if (!status) return { label: 'never run', tone: 'neutral' }
  if (status === 'OK') return { label: `OK · ${calls ?? 0} calls`, tone: 'success' }
  if (status === 'DEFERRED' || status === 'NOT_STARTED') return { label: status === 'DEFERRED' ? 'deferred' : 'not started', tone: 'warning' }
  if (status === 'CHAIN_BLOCKED' || status === 'HARD_STOP') return { label: status === 'HARD_STOP' ? 'hard stop' : 'blocked', tone: 'danger' }
  return { label: 'failed', tone: 'danger' }
}
