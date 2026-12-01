'use client'

import React, { Suspense } from 'react'
import { Spinner } from '@/design-system/loaders'
import { PartnerForm } from './PartnerForm'
import { PARTNER_KIND, usePartnerApi, type PartnerKind } from './partnerKind'

interface PartnerFormScreenProps {
  mode: 'create' | 'edit'
  partnerId?: number
  kind?: PartnerKind
}

export const PartnerFormScreen: React.FC<PartnerFormScreenProps> = ({ mode, partnerId, kind = PARTNER_KIND }) => {
  // PartnerForm reads the query string (returnTo), which needs a Suspense boundary.
  return <Suspense fallback={null}>{mode === 'create' ? <PartnerForm kind={kind} /> : <EditPartner partnerId={partnerId ?? 0} kind={kind} />}</Suspense>
}

const EditPartner: React.FC<{ partnerId: number; kind: PartnerKind }> = ({ partnerId, kind }) => {
  const { data, isLoading, isError } = usePartnerApi(kind).useDetail(partnerId, { skip: !partnerId })

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    )
  }
  if (isError || !data) {
    return <div className="py-24 text-center font-medium text-danger-600">Could not load this {kind.noun}.</div>
  }
  // Payment methods refresh live through the cache tag; the keyed form keeps typed values otherwise.
  return <PartnerForm key={data.id} partner={data} kind={kind} />
}
