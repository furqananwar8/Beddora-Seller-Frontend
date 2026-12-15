/** Where a partner (supplier, vendor, forwarder) opens: its profile. */
export const partnerProfileHref = (id: number) => `/dashboard/finance/partner-profile/${id}`

/** A payment request, opened in its detail view on the Payment Request screen. */
export const paymentRequestHref = (id: number) => `/dashboard/finance/payment-request?open=${id}`

/** A purchase order's detail page. */
export const purchaseOrderHref = (id: number) => `/dashboard/procurement/purchase-orders/${id}`
