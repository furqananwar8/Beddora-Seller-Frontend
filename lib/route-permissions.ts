export interface RoutePermission {
  pattern: string
  subject: string
}

/**
 * Longest-match first. Exact routes are checked before prefixes
 * so /dashboard/profit/products matches profit:products, not profit.
 */
export const ROUTE_PERMISSIONS: RoutePermission[] = [
  // Profit
  { pattern: '/dashboard/profit/dashboard', subject: 'profit:dashboard' },
  { pattern: '/dashboard/profit/settlement-report', subject: 'profit:settlement-report' },
  { pattern: '/dashboard/profit/products', subject: 'profit:products' },
  { pattern: '/dashboard/profit', subject: 'profit' },

  // PPC
  { pattern: '/dashboard/ppc/dashboard', subject: 'ppc' },
  { pattern: '/dayparting', subject: 'ppc:dayparting' },
  { pattern: '/dashboard/ppc/campaign-performance', subject: 'ppc:campaign-performance' },
  { pattern: '/dashboard/ppc/marketing-plan', subject: 'ppc:marketing-plan' },
  { pattern: '/dashboard/ppc', subject: 'ppc' },

  // Inventory
  { pattern: '/dashboard/inventory/planner', subject: 'inventory:planner' },
  { pattern: '/dashboard/inventory/shipments', subject: 'inventory:shipments' },
  { pattern: '/dashboard/inventory/adjustments', subject: 'inventory:planner' },
  { pattern: '/dashboard/inventory/stock-adjustment', subject: 'inventory:stock-adjustment' },
  { pattern: '/dashboard/inventory/channel-inventory', subject: 'inventory:channel-inventory' },
  { pattern: '/dashboard/inventory/channel-invp', subject: 'inventory:channel-invp' },
  { pattern: '/dashboard/inventory/warehouse-inventory', subject: 'inventory:warehouse-inventory' },
  { pattern: '/dashboard/inventory/samples', subject: 'inventory:samples' },
  { pattern: '/dashboard/inventory/inbound-receiving', subject: 'inventory:inbound-receiving' },
  { pattern: '/dashboard/inventory/seller-central', subject: 'inventory:planner' },
  { pattern: '/dashboard/inventory', subject: 'inventory' },

  // Finance
  { pattern: '/dashboard/finance/partner-profile', subject: 'finance:partner-profile' },
  { pattern: '/dashboard/finance/customers', subject: 'finance:customer-profile' },
  { pattern: '/dashboard/finance/bank-profile', subject: 'finance:bank-profile' },
  { pattern: '/dashboard/finance/cost-center', subject: 'finance:cost-center' },
  { pattern: '/dashboard/finance/payment-request', subject: 'finance:payment-request' },
  { pattern: '/dashboard/finance/payment-process', subject: 'finance:payment-process' },
  { pattern: '/dashboard/finance/cashflow-planning', subject: 'finance:cashflow-planning' },
  { pattern: '/dashboard/finance', subject: 'finance' },

  // Procurement
  { pattern: '/dashboard/procurement/dashboard', subject: 'procurement:dashboard' },
  { pattern: '/dashboard/procurement/po-forecast', subject: 'procurement:po-forecast' },
  { pattern: '/dashboard/procurement/products', subject: 'procurement:products' },
  { pattern: '/dashboard/procurement/purchase-orders', subject: 'procurement:purchase-orders' },
  { pattern: '/dashboard/procurement/purchase-invoices', subject: 'procurement:purchase-invoices' },
  { pattern: '/dashboard/procurement/packaging-lists', subject: 'procurement:packaging-lists' },
  { pattern: '/dashboard/procurement/price-analysis', subject: 'procurement:price-analysis' },
  { pattern: '/dashboard/procurement', subject: 'procurement' },

  // Shipping
  { pattern: '/dashboard/shipping/fbm-dashboard', subject: 'shipping:fbm-dashboard' },
  { pattern: '/dashboard/shipping/orders', subject: 'shipping:orders' },
  { pattern: '/dashboard/shipping/sku-change-requests', subject: 'shipping:sku-change-requests' },
  { pattern: '/dashboard/shipping/stock-dispatch', subject: 'shipping:stock-dispatch' },
  { pattern: '/dashboard/shipping/scan-handover', subject: 'shipping:scan-handover' },
  { pattern: '/dashboard/shipping/thrive-orders', subject: 'shipping:thrive-orders' },
  { pattern: '/dashboard/shipping/create', subject: 'shipping:orders' },
  { pattern: '/dashboard/shipping/bookings', subject: 'shipping:orders' },

  // Containers
  { pattern: '/dashboard/containers/cost-analysis', subject: 'containers:cost-analysis' },
  { pattern: '/dashboard/containers/sku-landed', subject: 'containers:sku-landed' },
  { pattern: '/dashboard/containers', subject: 'containers:containers' },

  // Breakeven
  { pattern: '/breakeven-analysis/period-analysis', subject: 'breakeven-analysis:period-analysis' },
  { pattern: '/breakeven-analysis/amazon', subject: 'breakeven-analysis:amazon' },
  { pattern: '/breakeven-analysis', subject: 'breakeven-analysis' },

  // Alerts
  { pattern: '/dashboard/alerts/fees', subject: 'alerts:fees' },
  { pattern: '/dashboard/alerts', subject: 'alerts' },

  // Settings
  { pattern: '/dashboard/settings/general', subject: 'settings:general' },
  { pattern: '/dashboard/settings/users', subject: 'settings:users' },
  { pattern: '/dashboard/settings/addresses', subject: 'settings:addresses' },
  { pattern: '/dashboard/settings/company', subject: 'settings:company' },
  { pattern: '/dashboard/settings/warehouses', subject: 'settings:warehouses' },
  { pattern: '/dashboard/settings/gst', subject: 'settings:gst' },
  { pattern: '/dashboard/settings/approvals', subject: 'settings:approvals' },
  { pattern: '/dashboard/settings/threepl-stats', subject: 'settings:threepl-stats' },
  { pattern: '/dashboard/settings', subject: 'settings' },
]

export function getRouteSubject(pathname: string): string | null {
  const match = ROUTE_PERMISSIONS
    .filter((r) => pathname === r.pattern || pathname.startsWith(r.pattern + '/'))
    .sort((a, b) => b.pattern.length - a.pattern.length)[0]

  return match?.subject ?? null
}

/**
 * Maps permission subjects to their actual application routes.
 * Order matters — the first match wins when picking a fallback redirect.
 */
export const SUBJECT_ROUTE_MAP: Record<string, string> = {
  'profit:dashboard': '/dashboard/profit/dashboard',
  'profit:products': '/dashboard/profit/products',
  'ppc:dayparting': '/dayparting',
  'ppc:campaign-performance': '/dashboard/ppc/campaign-performance',
  'ppc:marketing-plan': '/dashboard/ppc/marketing-plan',
  'inventory:planner': '/dashboard/inventory/planner',
  'finance:payment-request': '/dashboard/finance/payment-request',
  'procurement:products': '/dashboard/procurement/products',
  'shipping:fbm-dashboard': '/dashboard/shipping/fbm-dashboard',
  'shipping:orders': '/dashboard/shipping/orders',
  'shipping:scan-handover': '/dashboard/shipping/scan-handover',
  'breakeven-analysis:period-analysis': '/breakeven-analysis/period-analysis',
  'breakeven-analysis:amazon': '/breakeven-analysis/amazon',
  'alerts:fees': '/dashboard/alerts/fees',
  'settings:general': '/dashboard/settings/general',
  'settings:users': '/dashboard/settings/users',
}

/**
 * Given a user's permissions array, return the best redirect route.
 * Checks the default route first, then falls back to the first allowed route.
 */
export function getRedirectRoute(
  permissions: Array<{ action: string; subject: string }>
): string | null {
  const subjects = new Set(permissions.map((p) => p.subject))
  const defaultRoute = '/dashboard/profit/dashboard'

  // If the default route is allowed, use it
  if (subjects.has('profit:dashboard')) {
    return defaultRoute
  }

  // Otherwise pick the first allowed route in priority order
  for (const [subject, route] of Object.entries(SUBJECT_ROUTE_MAP)) {
    if (subjects.has(subject)) {
      return route
    }
  }

  // SUBJECT_ROUTE_MAP is sparse; any other granted subject still has a route in ROUTE_PERMISSIONS
  const granted = ROUTE_PERMISSIONS.find((r) => subjects.has(r.subject))
  // null = user has no accessible page; callers must not fall back to a guarded route (redirect loop)
  return granted?.pattern ?? null
}