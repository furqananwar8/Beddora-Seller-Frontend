import { useAppAbility } from './useAppAbility'

/** The Live Report audit tools (audit data exports, the "?" rules icon); the backend checks the same permission. */
export function useCanAuditReports(): boolean {
  return useAppAbility().can('read', 'profit:channel-report.audit')
}
