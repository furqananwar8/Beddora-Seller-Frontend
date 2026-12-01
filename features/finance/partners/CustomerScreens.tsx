'use client'

import React from 'react'
import { PartnerFormScreen } from './PartnerFormScreen'
import { PartnerListScreen } from './PartnerListScreen'
import { CUSTOMER_KIND } from './partnerKind'

/** Finance > Customers: the partner screens without a type. */
export const CustomerListScreen: React.FC = () => <PartnerListScreen kind={CUSTOMER_KIND} />

export const CustomerFormScreen: React.FC<{ mode: 'create' | 'edit'; customerId?: number }> = ({ mode, customerId }) => (
  <PartnerFormScreen mode={mode} partnerId={customerId} kind={CUSTOMER_KIND} />
)
