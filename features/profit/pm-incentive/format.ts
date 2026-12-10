const whole = (value: number) => Math.round(value).toLocaleString('en-US')

/** `PKR 50,000`: incentives are always whole rupees. */
export const formatPkr = (value: number) => `PKR ${whole(value)}`

/** `$72,000`: sales are shown to the dollar. */
export const formatUsd = (value: number) => `$${whole(value)}`

/** `$72,000` / `CA$72,000` / `MX$72,000`: a whole-unit amount in the report currency. */
export const formatMoney = (value: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(value))

export const formatAmount = whole
