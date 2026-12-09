'use client'

import React from 'react'
import Link from 'next/link'
import { Modal } from '@/design-system/modals'
import type { PoLastPurchase } from '@/services/api/procurement.api'
import { formatCurrency, formatDate } from '@/utils/format'
import { PoStatusBadge } from '../shared/poMeta'

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-border py-2 last:border-b-0">
    <dt className="text-sm text-text-muted">{label}</dt>
    <dd className="text-right text-sm font-medium text-text-primary">{children}</dd>
  </div>
)

interface LastPurchaseModalProps {
  purchase: PoLastPurchase | null
  /** Shown in the title, e.g. the product's SKU. */
  productLabel?: string
  onClose: () => void
}

/** Where a product's last purchase price came from: the latest PO that had it, whoever the supplier was. */
export const LastPurchaseModal: React.FC<LastPurchaseModalProps> = ({ purchase, productLabel, onClose }) => (
  <Modal isOpen={!!purchase} onClose={onClose} title={productLabel ? `Last purchase · ${productLabel}` : 'Last purchase'} size="md">
    {purchase && (
      <dl>
        <Row label="Unit price">{purchase.unitPrice != null ? formatCurrency(purchase.unitPrice, purchase.currency) : '—'}</Row>
        <Row label="Purchase order">
          <Link href={`/dashboard/procurement/purchase-orders/${purchase.purchaseOrderId}`} className="text-primary-600 hover:underline">
            {purchase.poNo} ↗
          </Link>
        </Row>
        <Row label="Supplier">{purchase.supplier.name}</Row>
        <Row label="Ordered on">{formatDate(purchase.purchaseDate)}</Row>
        <Row label="Units ordered">{purchase.unitsOrdered.toLocaleString()}</Row>
        <Row label="PO status">
          <PoStatusBadge status={purchase.status} />
        </Row>
      </dl>
    )}
  </Modal>
)
