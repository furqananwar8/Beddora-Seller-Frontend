import type {
  BookingJobDto,
  BookShipmentBody,
  ChannelInfo,
  ChannelOrderDetail,
  OrderBookingHistoryItem,
  OrderListItem,
  OrdersOverview,
  OrdersOverviewParams,
  ChannelOrderListParams,
  ChannelOrderRef,
  HsCodeOption,
  ParcelShipmentDto,
  ParcelShipmentListItem,
  ShipmentDraftDto,
  ShipmentDraftSummary,
  ShipmentListParams,
  ShipmentSummary,
  ShippingConfig,
  ShippingProduct,
  ShipFromOption,
} from '@/features/shipping/types'
import { baseApi } from './baseApi'
import { Envelope, Page, unwrap } from './finance.api'
import { csv } from './queryParams'

/**
 * Parcel shipping over Stallion, Shippo, UniUni and FedEx. The rate stream (SSE) and document downloads are plain
 * `fetch` calls: see `features/shipping/useRateStream.ts` and `features/shipping/print/usePrintDocument.ts`.
 */
export const shippingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getShippingConfig: builder.query<ShippingConfig, void>({
      query: () => '/shipping/config',
      transformResponse: (response: Envelope<ShippingConfig>) => unwrap(response),
      providesTags: ['ShippingConfig'],
      keepUnusedDataFor: 600,
    }),
    /** Saved ship-from addresses, then warehouses. */
    getShipFromOptions: builder.query<ShipFromOption[], void>({
      query: () => '/shipping/ship-from',
      transformResponse: (response: Envelope<ShipFromOption[]>) => unwrap(response),
      providesTags: ['ShipFromAddresses', 'Warehouses', 'CompanyDetails'],
    }),
    /** The HS codes we ship under (the Customs lines dropdown). */
    getHsCodes: builder.query<HsCodeOption[], void>({
      query: () => '/shipping/hs-codes',
      transformResponse: (response: Envelope<HsCodeOption[]>) => unwrap(response),
      keepUnusedDataFor: 3600,
    }),
    searchShippingProducts: builder.query<ShippingProduct[], { search: string; limit?: number }>({
      query: ({ search, limit = 20 }) => ({ url: '/shipping/products', params: { search: search || undefined, limit } }),
      transformResponse: (response: Envelope<ShippingProduct[]>) => unwrap(response),
    }),
    /** Keeps the box size typed while booking on a product that had none (only what the product lacks is filled). */
    rememberProductPackage: builder.mutation<{ saved: string[] }, { id: number; size: { lengthCm: number; widthCm: number; heightCm: number; weightKg: number } }>({
      query: ({ id, size }) => ({ url: `/shipping/products/${id}/package`, method: 'PATCH', body: size }),
      transformResponse: (response: Envelope<{ saved: string[] }>) => unwrap(response),
    }),
    getShipments: builder.query<Page<ParcelShipmentListItem>, ShipmentListParams>({
      query: ({ search, providers, statuses, ...params }) => ({
        url: '/shipping/shipments',
        params: { ...params, search: search || undefined, providers: csv(providers), statuses: csv(statuses) },
      }),
      providesTags: ['ShippingShipments'],
    }),
    getShipmentSummary: builder.query<ShipmentSummary, void>({
      query: () => '/shipping/shipments/summary',
      transformResponse: (response: Envelope<ShipmentSummary>) => unwrap(response),
      providesTags: ['ShippingShipments'],
    }),
    getShipment: builder.query<ParcelShipmentDto, number>({
      query: (id) => `/shipping/shipments/${id}`,
      transformResponse: (response: Envelope<ParcelShipmentDto>) => unwrap(response),
      providesTags: (_result, _error, id) => [{ type: 'ShippingShipments', id }],
    }),
    /** `idempotencyKey` is made once per Book click and resent on a retry, so a replay returns the same shipment. */
    bookShipment: builder.mutation<ParcelShipmentDto, { body: BookShipmentBody; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({ url: '/shipping/shipments', method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } }),
      transformResponse: (response: Envelope<ParcelShipmentDto>) => unwrap(response),
      invalidatesTags: ['ShippingShipments', 'ShippingChannelOrders'],
    }),
    /** Starts a booking in the background (202). Same key again joins the running one. */
    startBooking: builder.mutation<BookingJobDto, { body: BookShipmentBody; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({ url: '/shipping/shipments/jobs', method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } }),
      transformResponse: (response: Envelope<BookingJobDto>) => unwrap(response),
    }),
    /** The latest booking attempt for an order (or none): how a refreshed page finds one still running. */
    getOrderBookingJob: builder.query<BookingJobDto | null, ChannelOrderRef>({
      query: ({ channel, market, orderId }) => `/shipping/shipments/jobs/by-order/${channel}/${encodeURIComponent(market)}/${encodeURIComponent(orderId)}`,
      transformResponse: (response: Envelope<{ job: BookingJobDto | null }>) => unwrap(response).job,
    }),
    /** Every booking attempt on an order, newest first: Order History. */
    getOrderBookings: builder.query<OrderBookingHistoryItem[], ChannelOrderRef>({
      query: ({ channel, market, orderId }) => `/shipping/channel-orders/${channel}/${encodeURIComponent(market)}/${encodeURIComponent(orderId)}/bookings`,
      transformResponse: (response: Envelope<OrderBookingHistoryItem[]>) => unwrap(response),
      providesTags: ['ShippingChannelOrders', 'ShippingShipments'],
      keepUnusedDataFor: 0,
    }),
    getBookingJob: builder.query<BookingJobDto, string>({
      query: (key) => `/shipping/shipments/jobs/${encodeURIComponent(key)}`,
      transformResponse: (response: Envelope<BookingJobDto>) => unwrap(response),
    }),
    getShipmentDrafts: builder.query<Page<ShipmentDraftSummary>, { page: number; limit: number }>({
      query: (params) => ({ url: '/shipping/shipments/drafts', params }),
      providesTags: ['ShippingDrafts'],
    }),
    getShipmentDraft: builder.query<ShipmentDraftDto, number>({
      query: (id) => `/shipping/shipments/drafts/${id}`,
      transformResponse: (response: Envelope<ShipmentDraftDto>) => unwrap(response),
      keepUnusedDataFor: 0,
    }),
    /** Creates the draft, or updates it when `id` is given. */
    saveShipmentDraft: builder.mutation<ShipmentDraftDto, { id?: number | null; values: Record<string, unknown> }>({
      query: (body) => ({ url: '/shipping/shipments/drafts', method: 'PUT', body }),
      transformResponse: (response: Envelope<ShipmentDraftDto>) => unwrap(response),
      invalidatesTags: ['ShippingDrafts', 'ShippingChannelOrders'],
    }),
    deleteShipmentDraft: builder.mutation<void, number>({
      query: (id) => ({ url: `/shipping/shipments/drafts/${id}`, method: 'DELETE' }),
      invalidatesTags: ['ShippingDrafts', 'ShippingChannelOrders'],
    }),
    cancelShipment: builder.mutation<ParcelShipmentDto, number>({
      query: (id) => ({ url: `/shipping/shipments/${id}/cancel`, method: 'POST' }),
      transformResponse: (response: Envelope<ParcelShipmentDto>) => unwrap(response),
      invalidatesTags: ['ShippingShipments', 'ShippingChannelOrders'],
    }),
    refreshTracking: builder.mutation<ParcelShipmentDto, number>({
      query: (id) => ({ url: `/shipping/shipments/${id}/tracking/refresh`, method: 'POST' }),
      transformResponse: (response: Envelope<ParcelShipmentDto>) => unwrap(response),
      invalidatesTags: ['ShippingShipments', 'ShippingChannelOrders'],
    }),
    /** Retries marking the shipment's channel order shipped. */
    retryChannelSync: builder.mutation<ParcelShipmentDto, number>({
      query: (id) => ({ url: `/shipping/shipments/${id}/channel-sync`, method: 'POST' }),
      transformResponse: (response: Envelope<ParcelShipmentDto>) => unwrap(response),
      invalidatesTags: ['ShippingShipments', 'ShippingChannelOrders'],
    }),
    getOrderChannels: builder.query<ChannelInfo[], void>({
      query: () => '/shipping/channel-orders/channels',
      transformResponse: (response: Envelope<ChannelInfo[]>) => unwrap(response),
      keepUnusedDataFor: 600,
    }),
    getChannelOrders: builder.query<Page<OrderListItem>, ChannelOrderListParams>({
      query: ({ search, channels, countries, states, scan, ...params }) => ({
        url: '/shipping/channel-orders',
        params: { ...params, search: search || undefined, channels: csv(channels), countries: csv(countries), states: csv(states), scan: csv(scan) },
      }),
      providesTags: ['ShippingChannelOrders'],
    }),
    getOrdersOverview: builder.query<OrdersOverview, OrdersOverviewParams>({
      query: ({ channels, countries, ...params }) => ({ url: '/shipping/channel-orders/overview', params: { ...params, channels: csv(channels), countries: csv(countries) } }),
      transformResponse: (response: Envelope<OrdersOverview>) => unwrap(response),
      providesTags: ['ShippingChannelOrders', 'ShippingShipments'],
    }),
    getChannelOrder: builder.query<ChannelOrderDetail, ChannelOrderRef>({
      query: ({ channel, market, orderId }) => `/shipping/channel-orders/${channel}/${encodeURIComponent(market)}/${encodeURIComponent(orderId)}`,
      transformResponse: (response: Envelope<ChannelOrderDetail>) => unwrap(response),
      providesTags: ['ShippingChannelOrders'],
    }),
  }),
})

export const {
  useGetShippingConfigQuery,
  useGetShipFromOptionsQuery,
  useGetHsCodesQuery,
  useSearchShippingProductsQuery,
  useRememberProductPackageMutation,
  useGetShipmentsQuery,
  useGetShipmentSummaryQuery,
  useGetShipmentQuery,
  useBookShipmentMutation,
  useStartBookingMutation,
  useGetShipmentDraftsQuery,
  useGetShipmentDraftQuery,
  useSaveShipmentDraftMutation,
  useDeleteShipmentDraftMutation,
  useGetOrderBookingJobQuery,
  useGetBookingJobQuery,
  useGetOrderBookingsQuery,
  useCancelShipmentMutation,
  useRefreshTrackingMutation,
  useRetryChannelSyncMutation,
  useGetOrderChannelsQuery,
  useGetChannelOrdersQuery,
  useGetOrdersOverviewQuery,
  useGetChannelOrderQuery,
  useLazyGetChannelOrderQuery,
  useLazyGetShipmentQuery,
} = shippingApi
