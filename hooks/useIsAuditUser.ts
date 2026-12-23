import { useAppSelector } from '@/store/hooks'

/** The only accounts that see the audit tools. The backend keeps its own copy and enforces it for the exports. */
const AUDIT_USER_EMAILS = ['furqan@ezaccounts.ca', 'fahad@beddora.ca']

export function useIsAuditUser(): boolean {
  const email = useAppSelector((state) => state.auth.user?.email)
  return !!email && AUDIT_USER_EMAILS.includes(email.trim().toLowerCase())
}
