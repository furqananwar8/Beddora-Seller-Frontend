'use client'

import React, { useMemo, useState, Suspense } from 'react'
import { Sidebar, Header, ProtectedRoute } from '@/components/navigation'
import { useAppSelector, useAppDispatch } from '@/store/hooks'
import { clearCredentials } from '@/store/auth.slice'
import { useLogoutMutation } from '@/services/api/auth.api'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { NavIcons } from '@/components/navigation/icons'
import { setAmazonSession } from '@/store/amazon.slice'
import { useAppAbility } from '@/hooks/useAppAbility'
import { LIVE_REPORT_TABS, liveReportSubject } from '@/features/profit/channel-report/config/tabs'
import { pmViewSubject } from '@/features/profit/pm-incentive/pmViews'
import { AiAssistant } from '@/components/ai-assistant'
import { ExportTrackerProvider } from '@/components/export-tracker/ExportTracker'
import { BarcodeScannerProvider } from '@/features/barcode/BarcodeScannerProvider'
import { SYSTEM_EMAIL_ROUTE, SYSTEM_MENU_LABEL } from '@/features/system/email/routes'
import { MONITOR_ROUTE } from '@/features/system/monitor/monitorMeta'
import { LiveTracker } from '@/features/system/live-view/LiveTracker'
import { LIVE_VIEW_ROUTE } from '@/features/system/live-view/liveViewMeta'
import { useGetLiveViewAccessQuery } from '@/services/api/systemLiveView.api'
import { useGetEmailAccessQuery } from '@/services/api/systemEmail.api'
import { useGetMonitorAccessQuery } from '@/services/api/systemMonitor.api'

/** Routes whose content is shorter than the screen, so the layout sizes them below the header (`.ds-content-fit`). */
const ACTIVITY_ROUTE = '/admin/activity'

const FIT_BELOW_HEADER_ROUTES = [
  '/dashboard/settings/report-sync-management',
  '/dashboard/settings/general',
  '/dashboard/settings/users',
  '/dashboard/settings/addresses',
  '/dashboard/settings/approvals',
  '/dashboard/finance/payment-process',
]
// Same, but only the list itself: its new/edit pages are long forms that must keep scrolling
const FIT_BELOW_HEADER_EXACT = [
  '/dashboard/finance/payment-request',
  '/dashboard/finance/partner-aging',
  '/dashboard/finance/general-ledger',
  '/dashboard/finance/cashflow-planning',
  '/dashboard/inventory/shipments',
  '/dashboard/inventory/adjustments',
  '/dashboard/inventory/warehouse-inventory',
  '/dashboard/inventory/reconciliation',
  '/dashboard/inventory/samples',
  '/dashboard/inventory/inventory-aging',
  '/dashboard/inventory/planner',
  '/dashboard/containers',
  '/dashboard/containers/cost-analysis',
  '/dashboard/containers/sku-landed',
  '/breakeven-analysis/period-analysis',
  '/breakeven-analysis/amazon',
  '/dashboard/procurement/products',
  '/dashboard/procurement/purchase-orders',
  '/dashboard/procurement/purchase-invoices',
  '/dashboard/procurement/packaging-lists',
  '/dashboard/procurement/price-analysis',
  '/dashboard/shipping/orders',
  '/dashboard/shipping/sku-change-requests',
  '/dashboard/shipping/custom-orders',
  '/dashboard/shipping/stock-dispatch',
  '/dashboard/shipping/scan-handover',
]

export interface NavItem {
  label: string
  href: string
  subject: string
  action: string // <-- dynamic: 'read', 'write', 'manage', etc.
  icon?: React.ReactNode
  children?: Omit<NavItem, 'icon'>[]
  badge?: string
  disabled?: boolean
  /** Decided by the server, not by a permission: when set it replaces the permission check (System > Email). */
  allow?: boolean
}

/** Whether an item shows: the server's say when it has one, otherwise the user's permission. */
type NavEntry = { allow?: boolean; action: string; subject: string }

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)
  const [logout] = useLogoutMutation()
  const ability = useAppAbility()
  // A few accounts only, picked by the server (not a permission, so it is not in the Users permission dialog)
  const { data: emailAccess } = useGetEmailAccessQuery()
  const canOpenEmail = Boolean(emailAccess?.allowed)
  const { data: monitorAccess } = useGetMonitorAccessQuery()
  const canOpenMonitor = Boolean(monitorAccess?.allowed)
  const { data: liveViewAccess } = useGetLiveViewAccessQuery()
  const canOpenLiveView = Boolean(liveViewAccess?.allowed)
  const canOpenPmDashboard = ability.can('read', pmViewSubject('dashboard'))
  const canOpenPmIncentive = ability.can('read', pmViewSubject('incentive'))
  const canOpenPmManagers = ability.can('read', pmViewSubject('managers'))
  const canOpenActivity = ability.can('write', 'settings:users')
  const canOpenLiveReport = LIVE_REPORT_TABS.some((tab) => ability.can('read', liveReportSubject(tab.id)))

  const rawNavSections = useMemo(
    () => [
      {
        items: [
          {
            label: 'Profit',
            subject: 'profit',
            action: 'read',
            href: '/dashboard/profit/dashboard',
            icon: NavIcons.profit,
            children: [
              {
                label: 'Settlement Report',
                subject: 'profit:dashboard',
                action: 'read',
                href: '/dashboard/profit/dashboard',
              },
              // The newer Settlement Report screen (/dashboard/profit/settlement-report, permission profit:settlement-report)
              // is still in development: it stays out of the menu so there is one Settlement Report until it is ready.
              {
                label: 'Live Report',
                subject: 'profit:channel-report',
                // Each channel tab has its own permission: the screen opens for anyone who holds one of them
                allow: canOpenLiveReport,
                action: 'read',
                href: '/dashboard/profit/channel-report',
              },
              {
                label: 'Business Report',
                subject: 'profit:business-report',
                action: 'read',
                href: '/dashboard/profit/business-report',
              },
              {
                label: 'Products',
                subject: 'profit:products',
                action: 'read',
                href: '/dashboard/profit/products',
              },
              {
                label: 'PM Dashboard',
                subject: 'profit:pm-incentive',
                allow: canOpenPmDashboard,
                action: 'read',
                href: '/dashboard/profit/pm-dashboard',
              },
              {
                label: 'PM Incentive',
                subject: 'profit:pm-incentive',
                allow: canOpenPmIncentive,
                action: 'read',
                href: '/dashboard/profit/pm-incentive',
              },
              {
                label: 'PM Managers',
                subject: 'profit:pm-incentive',
                allow: canOpenPmManagers,
                action: 'read',
                href: '/dashboard/profit/pm-managers',
              },
            ],
          },
          {
            label: 'PPC',
            subject: 'ppc',
            action: 'read',
            href: '/dashboard/ppc/dashboard',
            icon: NavIcons.ppc,
            children: [
              {
                label: 'Campaign Performance',
                subject: 'ppc:campaign-performance',
                action: 'read',
                href: '/dashboard/ppc/campaign-performance',
              },
              {
                label: 'Marketing Plan',
                subject: 'ppc:marketing-plan',
                action: 'read',
                href: '/dashboard/ppc/marketing-plan',
              },
              // Day Parting is kept (its pages and permission stay) but is out of the menu for now:
              // {
              //   label: 'Day Parting',
              //   subject: 'ppc:dayparting',
              //   action: 'read',
              //   href: '/dayparting',
              // },
            ],
          },
          {
            label: 'Inventory Management',
            subject: 'inventory',
            action: 'read',
            href: '/dashboard/inventory',
            icon: NavIcons.inventory,
            children: [
              {
                label: 'Planner',
                subject: 'inventory:planner',
                action: 'read',
                href: '/dashboard/inventory/planner',
              },
              {
                label: 'Shipments',
                subject: 'inventory:shipments',
                action: 'read',
                href: '/dashboard/inventory/shipments',
              },
              {
                label: 'Adjustments',
                // Shares the Planner permission until the backend seeds 'inventory:adjustments'.
                subject: 'inventory:planner',
                action: 'read',
                href: '/dashboard/inventory/adjustments',
              },
              {
                label: 'Stock Adjustment',
                subject: 'inventory:stock-adjustment',
                action: 'read',
                href: '/dashboard/inventory/stock-adjustment',
              },
              {
                label: 'SKU Mapping',
                subject: 'inventory:sku-mapping',
                action: 'read',
                href: '/dashboard/inventory/sku-mapping',
              },
              {
                label: 'Warehouse Inventory',
                subject: 'inventory:warehouse-inventory',
                action: 'read',
                href: '/dashboard/inventory/warehouse-inventory',
              },
              {
                label: 'Reconciliation',
                subject: 'inventory:reconciliation',
                action: 'read',
                href: '/dashboard/inventory/reconciliation',
              },
              {
                label: 'Samples',
                subject: 'inventory:samples',
                action: 'read',
                href: '/dashboard/inventory/samples',
              },
              {
                label: 'Inbound Receiving',
                subject: 'inventory:inbound-receiving',
                action: 'read',
                href: '/dashboard/inventory/inbound-receiving',
              },
              {
                label: 'Inventory Aging',
                subject: 'inventory:inventory-aging',
                action: 'read',
                href: '/dashboard/inventory/inventory-aging',
              },
              {
                label: 'Seller Central',
                // Shares the Planner permission until the backend seeds 'inventory:seller-central'.
                subject: 'inventory:planner',
                action: 'read',
                href: '/dashboard/inventory/seller-central',
              },
            ],
          },
          {
            label: 'Channel Inventory',
            subject: 'inventory',
            action: 'read',
            href: '/dashboard/inventory/channel-inventory',
            icon: NavIcons.inventory,
            children: [
              {
                // Each channel's current stock (formerly "Channel Inventory (IP)" under Inventory Management)
                label: 'Inventory',
                subject: 'inventory:channel-inventory',
                action: 'read',
                href: '/dashboard/inventory/channel-inventory',
              },
              {
                label: 'Channel INVP',
                subject: 'inventory:channel-invp',
                action: 'read',
                href: '/dashboard/inventory/channel-invp',
              },
            ],
          },
          {
            label: 'Finance',
            subject: 'finance',
            action: 'read',
            href: '/dashboard/finance/partner-profile',
            icon: NavIcons.finance,
            children: [
              {
                label: 'Partner Profile',
                subject: 'finance:partner-profile',
                action: 'read',
                href: '/dashboard/finance/partner-profile',
              },
              {
                label: 'Customers',
                subject: 'finance:customer-profile',
                action: 'read',
                href: '/dashboard/finance/customers',
              },
              {
                label: 'Bank Profile',
                subject: 'finance:bank-profile',
                action: 'read',
                href: '/dashboard/finance/bank-profile',
              },
              {
                label: 'Cost Center',
                subject: 'finance:cost-center',
                action: 'read',
                href: '/dashboard/finance/cost-center',
              },
              {
                label: 'Payment Request',
                subject: 'finance:payment-request',
                action: 'read',
                href: '/dashboard/finance/payment-request',
              },
              {
                label: 'Payment Process',
                subject: 'finance:payment-process',
                action: 'read',
                href: '/dashboard/finance/payment-process',
              },
              {
                // Read from the payments being processed, so it shares their permission
                label: 'Partner Aging Report',
                subject: 'finance:payment-process',
                action: 'read',
                href: '/dashboard/finance/partner-aging',
              },
              {
                // Read from the payments being processed, so it shares their permission
                label: 'General Ledger',
                subject: 'finance:payment-process',
                action: 'read',
                href: '/dashboard/finance/general-ledger',
              },
              {
                label: 'Cashflow Planning',
                subject: 'finance:cashflow-planning',
                action: 'read',
                href: '/dashboard/finance/cashflow-planning',
              },
            ],
          },
          {
            label: 'Procurement',
            subject: 'procurement',
            action: 'read',
            href: '/dashboard/procurement/products',
            icon: NavIcons.procurement,
            children: [
              { label: 'Dashboard', subject: 'procurement:dashboard', action: 'read', href: '/dashboard/procurement/dashboard' },
              { label: 'Products', subject: 'procurement:products', action: 'read', href: '/dashboard/procurement/products' },
              { label: 'Purchase Orders', subject: 'procurement:purchase-orders', action: 'read', href: '/dashboard/procurement/purchase-orders' },
              { label: 'PO Forecast', subject: 'procurement:po-forecast', action: 'read', href: '/dashboard/procurement/po-forecast' },
              { label: 'PO Forecast targets', subject: 'procurement:po-forecast', action: 'read', href: '/dashboard/procurement/po-forecast/targets' },
              { label: 'Purchase Invoices', subject: 'procurement:purchase-invoices', action: 'read', href: '/dashboard/procurement/purchase-invoices' },
              { label: 'Packaging Lists', subject: 'procurement:packaging-lists', action: 'read', href: '/dashboard/procurement/packaging-lists' },
              { label: 'Price Analysis', subject: 'procurement:price-analysis', action: 'read', href: '/dashboard/procurement/price-analysis' },
            ],
          },
          {
            label: 'Shipping',
            subject: 'shipping:orders',
            action: 'read',
            href: '/dashboard/shipping/orders',
            icon: NavIcons.shipping,
            children: [
              { label: 'FBM Dashboard', subject: 'shipping:fbm-dashboard', action: 'read', href: '/dashboard/shipping/fbm-dashboard' },
              { label: 'Orders', subject: 'shipping:orders', action: 'read', href: '/dashboard/shipping/orders' },
              { label: 'SKU Change Requests', subject: 'shipping:sku-change-requests', action: 'read', href: '/dashboard/shipping/sku-change-requests' },
              { label: 'Custom Orders', subject: 'shipping:orders', action: 'read', href: '/dashboard/shipping/custom-orders' },
              { label: 'Scanned Handover', subject: 'shipping:scan-handover', action: 'read', href: '/dashboard/shipping/scan-handover' },
              { label: 'Stock Dispatch', subject: 'shipping:stock-dispatch', action: 'read', href: '/dashboard/shipping/stock-dispatch' },
              { label: 'Thrive Orders', subject: 'shipping:thrive-orders', action: 'read', href: '/dashboard/shipping/thrive-orders' },
            ],
          },
          {
            label: 'Containers',
            subject: 'containers',
            action: 'read',
            href: '/dashboard/containers',
            icon: NavIcons.containers,
            children: [
              { label: 'Containers', subject: 'containers:containers', action: 'read', href: '/dashboard/containers' },
              { label: 'Cost Analysis', subject: 'containers:cost-analysis', action: 'read', href: '/dashboard/containers/cost-analysis' },
              { label: 'SKU Landed Cost', subject: 'containers:sku-landed', action: 'read', href: '/dashboard/containers/sku-landed' },
            ],
          },
          {
            label: 'Breakeven Analysis',
            subject: 'breakeven-analysis',
            action: 'read',
            href: '/breakeven-analysis/period-analysis',
            icon: NavIcons.products,
            // One child per channel; add the next channel's analysis here and in the seed's breakeven-analysis subpages
            children: [
              {
                label: 'Period Analysis',
                subject: 'breakeven-analysis:period-analysis',
                action: 'read',
                href: '/breakeven-analysis/period-analysis',
              },
              {
                label: 'Amazon Analysis',
                subject: 'breakeven-analysis:amazon',
                action: 'read',
                href: '/breakeven-analysis/amazon',
              },
            ],
          },
          {
            label: 'Scanning Sessions',
            subject: 'barcode:scans',
            action: 'read',
            href: '/dashboard/barcode',
            icon: NavIcons.barcode,
            children: [
              { label: 'Scan Sessions', subject: 'barcode:scans', action: 'read', href: '/dashboard/barcode' },
              { label: 'Manual Returns', subject: 'barcode:manual-returns', action: 'read', href: '/dashboard/barcode/manual-returns' },
              { label: 'Scanned Codes', subject: 'barcode:scanned-codes', action: 'read', href: '/dashboard/barcode/scanned-codes' },
            ],
          },
          {
            label: 'Alerts',
            subject: 'alerts',
            action: 'read',
            href: '/dashboard/alerts/fees',
            icon: NavIcons.alerts,
            children: [{ label: 'Fees', subject: 'alerts:fees', action: 'read', href: '/dashboard/alerts/fees' }],
          },
          {
            label: SYSTEM_MENU_LABEL,
            subject: 'system',
            action: 'read',
            allow: canOpenEmail || canOpenMonitor || canOpenLiveView || canOpenActivity,
            href: canOpenEmail ? SYSTEM_EMAIL_ROUTE : canOpenMonitor ? MONITOR_ROUTE : canOpenLiveView ? LIVE_VIEW_ROUTE : ACTIVITY_ROUTE,
            icon: NavIcons.bell,
            children: [
              { label: 'Email', subject: 'system:email', action: 'read', allow: canOpenEmail, href: SYSTEM_EMAIL_ROUTE },
              { label: 'Jobs & Redis', subject: 'system:monitor', action: 'read', allow: canOpenMonitor, href: MONITOR_ROUTE },
              { label: 'Live view', subject: 'system:live-view', action: 'read', allow: canOpenLiveView, href: LIVE_VIEW_ROUTE },
              { label: 'Activity timeline', subject: 'settings:users', action: 'write', allow: canOpenActivity, href: ACTIVITY_ROUTE },
            ],
          },
          {
            label: 'Settings',
            subject: 'settings',
            action: 'read',
            href: '/dashboard/settings',
            icon: NavIcons.settings,
            children: [
              {
                label: 'Report Sync Managemnet',
                subject: 'settings:report-sync-management',
                action: 'read',
                href: '/dashboard/settings/report-sync-management'
              },
              {
                label: 'General',
                subject: 'settings:general',
                action: 'read',
                href: '/dashboard/settings/general',
              },
              {
                label: 'Users',
                subject: 'settings:users',
                action: 'read',
                href: '/dashboard/settings/users',
              },
              {
                label: 'Addresses',
                subject: 'settings:addresses',
                action: 'read',
                href: '/dashboard/settings/addresses',
              },
              {
                label: 'Company',
                subject: 'settings:company',
                action: 'read',
                href: '/dashboard/settings/company',
              },
              {
                label: 'Warehouses',
                subject: 'settings:warehouses',
                action: 'read',
                href: '/dashboard/settings/warehouses',
              },
              {
                label: 'GST',
                subject: 'settings:gst',
                action: 'read',
                href: '/dashboard/settings/gst',
              },
              {
                label: 'Approvals',
                subject: 'settings:approvals',
                action: 'read',
                href: '/dashboard/settings/approvals',
              },
              {
                label: 'Thrive 3PL stats',
                subject: 'settings:threepl-stats',
                action: 'read',
                href: '/dashboard/settings/threepl-stats',
              },
            ],
          },
        ],
      },
    ],
    [canOpenEmail, canOpenMonitor, canOpenLiveView, canOpenActivity, canOpenLiveReport]
  )

  // Filter sidebar using EACH item's own action + subject
  const navSections = useMemo(() => {
    const canSee = (entry: NavEntry) => entry.allow ?? ability.can(entry.action, entry.subject)
    return rawNavSections
      .map((section) => ({
        ...section,
        items: section.items
          .map((item) => {
            const visibleChildren = item.children?.filter((child) => canSee(child)) ?? []

            // Show parent if user has the parent's required action OR has visible children
            const canSeeParent = canSee(item)
            if (!canSeeParent && visibleChildren.length === 0) {
              return null
            }

            return { ...item, children: visibleChildren }
          })
          .filter((item): any => item !== null),
      }))
      .filter((section) => section.items.length > 0)
  }, [rawNavSections, ability])

  const [marketplaceValue, setMarketplaceValue] = useState('amazon-us')
  const [periodValue, setPeriodValue] = useState('last-30-days')
  const [activeDashboardTab, setActiveDashboardTabState] = useState('tiles')
  const pathname = usePathname()

  React.useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'AMAZON_AUTH_SUCCESS') {
        const p = event.data.payload
        dispatch(
          setAmazonSession({
            sessionId: p.sessionId,
            profileId: p.profileId || null,
            region: p.region || null,
            email: p.email || null,
            name: p.name || null,
            isConnected: true,
          })
        )
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [dispatch])

  const setActiveDashboardTab = React.useCallback((tabId: string) => {
    setActiveDashboardTabState(tabId)
    const params = new URLSearchParams(window.location.search)
    params.set('tab', tabId)
    router.replace(`${pathname}?${params.toString()}`)
  }, [pathname, router])

  const marketplaceOptions = [
    { value: 'amazon-us', label: 'Amazon US' },
    { value: 'amazon-uk', label: 'Amazon UK' },
  ]

  const periodOptions = [
    { value: 'last-7-days', label: 'Last 7 Days' },
    { value: 'last-30-days', label: 'Last 30 Days' },
    { value: 'last-90-days', label: 'Last 90 Days' },
  ]

  const dashboardTabs = useMemo(
    () => [
      {
        id: 'tiles',
        label: 'Tiles',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z"
            />
          </svg>
        ),
      },
      {
        id: 'chart',
        // Hidden from the header for now; set to false to bring it back
        hidden: true,
        label: 'Chart',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
        ),
      },
      {
        id: 'pnl',
        // Hidden from the header for now; set to false to bring it back
        hidden: true,
        label: 'P&L',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        ),
      },
      {
        id: 'map',
        // Hidden from the header for now; set to false to bring it back
        hidden: true,
        label: 'Map',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
            />
          </svg>
        ),
      },
      {
        id: 'trends',
        // Hidden from the header for now; set to false to bring it back
        hidden: true,
        label: 'Trends',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
            />
          </svg>
        ),
      },
    ],
    []
  )

  const isProfitDashboard = pathname?.includes('/dashboard/profit/dashboard')
  const isEbayDashboard = pathname?.includes('/dashboard/ebay/dashboard')
  const isSettlementReport = pathname?.includes('/dashboard/profit/settlement-report')
  const isChannelReport = pathname?.includes('/dashboard/profit/channel-report')
  const showDashboardTabs = isProfitDashboard || isEbayDashboard
  // Live Report: a tab per channel the user may open; the tab is kept in ?tab= like the dashboard's
  const liveReportTabs = LIVE_REPORT_TABS.filter((tab) => ability.can('read', liveReportSubject(tab.id))).map((tab) => ({ ...tab, icon: null }))
  const activeLiveReportTab = liveReportTabs.find((tab) => tab.id === activeDashboardTab)?.id ?? liveReportTabs[0]?.id
  // Short screens that should not scroll the whole document (see .ds-content-fit)
  const fitsBelowHeader = FIT_BELOW_HEADER_ROUTES.some((route) => pathname?.includes(route)) || FIT_BELOW_HEADER_EXACT.includes(pathname?.replace(/\/$/, '') ?? '')

  const handleLogout = React.useCallback(async () => {
    try {
      await logout().unwrap()
    } catch (error) {
      console.error('Logout error', error)
    } finally {
      dispatch(clearCredentials())
      router.push('/login')
    }
  }, [dispatch, router, logout])

  return (
    <ProtectedRoute>
      <BarcodeScannerProvider>
      <ExportTrackerProvider>
      <div className="ds-page">
        <Sidebar
          sections={navSections as any}
          user={{
            id: user?.id,
            avatarVersion: user?.avatarVersion,
            name: user?.name,
            email: user?.email || ''
          }}
        />
        <div className="ds-main">
          {(showDashboardTabs || isChannelReport) && (
            <Suspense fallback={null}>
              <DashboardTabSync onTabChange={setActiveDashboardTabState} />
            </Suspense>
          )}
          <Header
            user={user || undefined}
            onLogout={handleLogout}
            marketplaceOptions={marketplaceOptions}
            periodOptions={periodOptions}
            marketplaceValue={marketplaceValue}
            periodValue={periodValue}
            onMarketplaceChange={setMarketplaceValue}
            onPeriodChange={setPeriodValue}
            dashboardTitle={showDashboardTabs ? 'Dashboard' : isChannelReport ? 'Live Report' : undefined}
            dashboardTabs={showDashboardTabs ? dashboardTabs.filter((tab) => !tab.hidden) : isChannelReport ? liveReportTabs : undefined}
            activeDashboardTab={showDashboardTabs ? activeDashboardTab : isChannelReport ? activeLiveReportTab : undefined}
            onDashboardTabChange={showDashboardTabs || isChannelReport ? setActiveDashboardTab : undefined}
          />
          <main className={fitsBelowHeader ? 'ds-content ds-content-fit' : 'ds-content'}>{children}</main>
          <AiAssistant />
          <LiveTracker />
        </div>
      </div>
      </ExportTrackerProvider>
      </BarcodeScannerProvider>
    </ProtectedRoute>
  )
}

function DashboardTabSync({ onTabChange }: { onTabChange: (tab: string) => void }) {
  const searchParams = useSearchParams()
  const tab = searchParams?.get('tab') || 'tiles'
  React.useEffect(() => {
    onTabChange(tab)
  }, [tab, onTabChange])
  return null
}