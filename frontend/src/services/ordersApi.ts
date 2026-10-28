import { baseApi } from './baseApi';
import type {
  CancelOrderRequest,
  CheckoutRequest,
  OrderDetail,
  OrderSummaryItem,
} from '@/types/orders';

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    checkout: builder.mutation<OrderDetail, CheckoutRequest>({
      query: (body) => ({
        url: '/checkout/',
        method: 'POST',
        headers: {
          'Idempotency-Key': body.idempotency_key,
        },
        body,
      }),
      invalidatesTags: ['Cart', 'Order'],
    }),
    getOrders: builder.query<OrderSummaryItem[], void>({
      query: () => ({
        url: '/orders/',
        method: 'GET',
      }),
      providesTags: ['Order'],
    }),
    getOrderById: builder.query<OrderDetail, string>({
      query: (orderId) => ({
        url: `/orders/${orderId}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    cancelOrder: builder.mutation<OrderDetail, CancelOrderRequest>({
      query: ({ orderId, reason }) => ({
        url: `/orders/${orderId}/cancel/`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Order', 'Cart'],
    }),
  }),
});

export const {
  useCheckoutMutation,
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCancelOrderMutation,
} = ordersApi;
