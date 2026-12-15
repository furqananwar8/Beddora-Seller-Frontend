import { baseApi } from './baseApi'
import { unwrap } from './finance.api'

/** The screens whose approval comments can @mention people (each lists only people who can open its records). */
export type MentionScope = 'payment-request' | 'purchase-order' | 'purchase-invoice' | 'price-analysis' | 'payment-process' | 'packaging-list' | 'stock-count' | 'manual-return'

export interface MentionPerson {
  id: number
  name: string | null
  email: string
}

export const mentionsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getMentionPeople: b.query<MentionPerson[], { scope: MentionScope; search?: string }>({
      query: ({ scope, search }) => ({ url: '/mentions/people', params: { scope, search: search || undefined } }),
      transformResponse: unwrap,
    }),
    /** How every person reads when mentioned, so comments can be drawn with their mentions highlighted. */
    getMentionNames: b.query<string[], void>({
      query: () => '/mentions/names',
      transformResponse: unwrap,
    }),
  }),
})

export const { useGetMentionPeopleQuery, useGetMentionNamesQuery } = mentionsApi
