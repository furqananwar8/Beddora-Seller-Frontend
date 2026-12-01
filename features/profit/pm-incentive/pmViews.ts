export type PmView = 'incentive' | 'managers'

/** The tabs of Profit > PM Incentive; each has its own permission, `profit:pm-incentive.<value>` (Settings > Users > Feature access). */
export const PM_VIEWS = [
  { value: 'incentive' as const, label: 'PM Incentive' },
  { value: 'managers' as const, label: 'PM Managers' },
]

export const pmViewSubject = (view: PmView) => `profit:pm-incentive.${view}`
