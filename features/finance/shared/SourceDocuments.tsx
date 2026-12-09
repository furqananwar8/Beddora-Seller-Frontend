'use client'

import React from 'react'
import { requestSourcePdfPath, useGetRequestSourceDocumentsQuery, type FinanceDocument, type RequestSourceQuery } from '@/services/api/finance.api'
import { DocumentChips } from './DocumentChips'

/** The system PDF as a chip: a document whose route is the PDF endpoint, so it previews and downloads like any other. */
const pdfDocument = (label: string, id: number): FinanceDocument => ({ id: String(id), originalName: `${label}.pdf`, mimeType: 'application/pdf', sizeBytes: 0, createdAt: '', uploadedBy: { id: 0, name: null } })

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1">
    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</p>
    {children}
  </div>
)

/**
 * What sits behind a payment request, labelled by owner: "PO documents" (files on the PO's other requests),
 * "Purchase Invoice documents", and our own generated PDF of what is being paid. Renders nothing when there is none.
 */
export const SourceDocuments: React.FC<RequestSourceQuery & { className?: string; emptyText?: string }> = ({ className, emptyText, ...query }) => {
  const skip = !query.purchaseOrderId && !query.purchaseInvoiceId
  const { data } = useGetRequestSourceDocumentsQuery(query, { skip })
  const { purchaseOrder, purchaseInvoice, pdf } = data ?? {}
  if (!pdf && !purchaseOrder?.documents.length && !purchaseInvoice?.documents.length) return emptyText ? <span className="text-sm text-text-muted">{emptyText}</span> : null

  return (
    <div className={className ?? 'space-y-3'}>
      {pdf && (
        <Group title="System generated PDF">
          <DocumentChips documents={[pdfDocument(pdf.label, pdf.id)]} documentPath={() => requestSourcePdfPath(pdf)} />
        </Group>
      )}
      {purchaseOrder && purchaseOrder.documents.length > 0 && (
        <Group title={`PO documents · ${purchaseOrder.poNo}`}>
          <DocumentChips documents={purchaseOrder.documents} />
        </Group>
      )}
      {purchaseInvoice && purchaseInvoice.documents.length > 0 && (
        <Group title={`Purchase Invoice documents · ${purchaseInvoice.invoiceRef}`}>
          <DocumentChips documents={purchaseInvoice.documents} />
        </Group>
      )}
    </div>
  )
}
