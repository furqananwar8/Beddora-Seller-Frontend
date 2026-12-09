export type PmView = 'dashboard' | 'incentive' | 'managers'

/** The tabs of Profit > PM Incentive; each has its own permission, `profit:pm-incentive.<value>` (Settings > Users > Feature access). */
export const PM_VIEWS = [
  { value: 'dashboard' as const, label: 'PM Dashboard' },
  { value: 'incentive' as const, label: 'PM Incentive' },
  { value: 'managers' as const, label: 'PM Managers' },
]

export const pmViewSubject = (view: PmView) => `profit:pm-incentive.${view}`

/** Assigning products on one sales channel is its own permission under PM Managers, `profit:pm-incentive.managers.assign-products.<channel>`. */
export const pmAssignSubject = (channel: string) => `${pmViewSubject('managers')}.assign-products.${channel}`
