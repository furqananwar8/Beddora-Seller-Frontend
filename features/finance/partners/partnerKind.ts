import {
  useAddCustomerDocumentsMutation,
  useAddCustomerPaymentMethodMutation,
  useAddPartnerDocumentsMutation,
  useAddPaymentMethodMutation,
  useCreateCustomerMutation,
  useCreatePartnerMutation,
  useDeleteCustomerMutation,
  useDeleteCustomersMutation,
  useDeletePartnerMutation,
  useDeletePartnersMutation,
  useGetCustomerQuery,
  useGetCustomersQuery,
  useGetPartnerQuery,
  useGetPartnersQuery,
  useLazyCheckCustomerNameQuery,
  useLazyCheckPartnerNameQuery,
  useRemoveCustomerPaymentMethodMutation,
  useRemovePaymentMethodMutation,
  useUpdateCustomerMutation,
  useUpdatePartnerMutation,
} from '@/services/api/finance.api'

/**
 * Partner Profile and Customers are the same screens over the same kind of record. A kind says where one lives,
 * how it is worded, and whether it carries a vendor / supplier type; `usePartnerApi` hands back its endpoints.
 */
export interface PartnerKind {
  id: 'PARTNER' | 'CUSTOMER'
  /** Screen route. */
  base: string
  /** "partner" / "customer", for headings and messages. */
  noun: string
  plural: string
  /** Partners are vendors or suppliers; customers have no type. */
  typed: boolean
  /** Which finance capability lets the user change these records. */
  writeCapability: 'canWritePartners' | 'canWriteCustomers'
}

export const PARTNER_KIND: PartnerKind = { id: 'PARTNER', base: '/dashboard/finance/partner-profile', noun: 'partner', plural: 'partners', typed: true, writeCapability: 'canWritePartners' }
export const CUSTOMER_KIND: PartnerKind = { id: 'CUSTOMER', base: '/dashboard/finance/customers', noun: 'customer', plural: 'customers', typed: false, writeCapability: 'canWriteCustomers' }

const PARTNER_API = {
  useList: useGetPartnersQuery,
  useDetail: useGetPartnerQuery,
  useCheckName: useLazyCheckPartnerNameQuery,
  useCreate: useCreatePartnerMutation,
  useUpdate: useUpdatePartnerMutation,
  useRemove: useDeletePartnerMutation,
  useRemoveMany: useDeletePartnersMutation,
  useAddPaymentMethod: useAddPaymentMethodMutation,
  useRemovePaymentMethod: useRemovePaymentMethodMutation,
  useAddDocuments: useAddPartnerDocumentsMutation,
}

const CUSTOMER_API: typeof PARTNER_API = {
  useList: useGetCustomersQuery,
  useDetail: useGetCustomerQuery,
  useCheckName: useLazyCheckCustomerNameQuery,
  useCreate: useCreateCustomerMutation,
  useUpdate: useUpdateCustomerMutation,
  useRemove: useDeleteCustomerMutation,
  useRemoveMany: useDeleteCustomersMutation,
  useAddPaymentMethod: useAddCustomerPaymentMethodMutation,
  useRemovePaymentMethod: useRemoveCustomerPaymentMethodMutation,
  useAddDocuments: useAddCustomerDocumentsMutation,
}

/** A kind never changes for a mounted screen, so picking its hooks here keeps the hook order stable. */
export const usePartnerApi = (kind: PartnerKind) => (kind.id === 'CUSTOMER' ? CUSTOMER_API : PARTNER_API)
