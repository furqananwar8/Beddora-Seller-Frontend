'use client'

import React from 'react'
import { PoDashboard } from './dashboard/PoDashboard'
import { PoListScreen } from './PoListScreen'
import { usePoTab } from './PoTabs'

/** Purchase orders: the dashboard first, then the list. */
export const PurchaseOrdersScreen: React.FC = () => (usePoTab()[0] === 'dashboard' ? <PoDashboard /> : <PoListScreen />)
