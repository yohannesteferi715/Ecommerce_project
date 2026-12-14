import { apiBaseUrl, baseApi } from './baseApi';
import type {
  CancelOrderRequest,
  CheckoutRequest,
  OrderDetail,
  OrderFilterParams,
  OrderReturnRequest,
  OrderSummaryItem,
  OrderSummaryStats,
  PaginatedOrdersResponse,
  ReorderResult,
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
    getOrders: builder.query<OrderSummaryItem[], OrderFilterParams | void>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        if (params?.search) queryParams.set('search', params.search);
        if (params?.status) queryParams.set('status', params.status);
        if (params?.start_date) queryParams.set('start_date', params.start_date);
        if (params?.end_date) queryParams.set('end_date', params.end_date);
        if (params?.sort) queryParams.set('sort', params.sort);
        if (params?.archived) queryParams.set('archived', params.archived);
        if (params?.page) queryParams.set('page', String(params.page));
        if (params?.page_size) queryParams.set('page_size', String(params.page_size));

        const qs = queryParams.toString();
        return {
          url: `/orders/${qs ? `?${qs}` : ''}`,
          method: 'GET',
        };
      },
      transformResponse: (response: PaginatedOrdersResponse | OrderSummaryItem[]) => {
        if (Array.isArray(response)) {
          return response;
        }
        return response?.results || [];
      },
      providesTags: ['Order'],
    }),
    getPaginatedOrders: builder.query<PaginatedOrdersResponse, OrderFilterParams | void>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        queryParams.set('page', String(params?.page || 1));
        if (params?.page_size) queryParams.set('page_size', String(params.page_size));
        if (params?.search) queryParams.set('search', params.search);
        if (params?.status) queryParams.set('status', params.status);
        if (params?.start_date) queryParams.set('start_date', params.start_date);
        if (params?.end_date) queryParams.set('end_date', params.end_date);
        if (params?.sort) queryParams.set('sort', params.sort);
        if (params?.archived) queryParams.set('archived', params.archived);

        return {
          url: `/orders/?${queryParams.toString()}`,
          method: 'GET',
        };
      },
      providesTags: ['Order'],
    }),
    getOrderSummary: builder.query<OrderSummaryStats, void>({
      query: () => ({
        url: '/orders/summary/',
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
    archiveOrder: builder.mutation<OrderDetail, string>({
      query: (orderId) => ({
        url: `/orders/${orderId}/archive/`,
        method: 'POST',
      }),
      invalidatesTags: ['Order'],
    }),
    restoreOrder: builder.mutation<OrderDetail, string>({
      query: (orderId) => ({
        url: `/orders/${orderId}/restore/`,
        method: 'POST',
      }),
      invalidatesTags: ['Order'],
    }),
    reorder: builder.mutation<ReorderResult, string>({
      query: (orderId) => ({
        url: `/orders/${orderId}/reorder/`,
        method: 'POST',
      }),
      invalidatesTags: ['Cart', 'Order'],
    }),
    requestReturn: builder.mutation<
      OrderReturnRequest,
      { orderId: string; reason: string; details?: string }
    >({
      query: ({ orderId, reason, details }) => ({
        url: `/orders/${orderId}/return/`,
        method: 'POST',
        body: { reason, details },
      }),
      invalidatesTags: ['Order'],
    }),
  }),
});

export const {
  useCheckoutMutation,
  useGetOrdersQuery,
  useGetPaginatedOrdersQuery,
  useGetOrderSummaryQuery,
  useGetOrderByIdQuery,
  useCancelOrderMutation,
  useArchiveOrderMutation,
  useRestoreOrderMutation,
  useReorderMutation,
  useRequestReturnMutation,
} = ordersApi;

/**
 * Download an order's PDF invoice using configured API base URL and HttpOnly auth cookies.
 */
export async function downloadOrderInvoice(orderId: string, orderNumber: string): Promise<void> {
  const invoiceUrl = `${apiBaseUrl}/orders/${orderId}/invoice/`;
  let res = await fetch(invoiceUrl, { credentials: 'include' });

  if (res.status === 401) {
    const refreshRes = await fetch(`${apiBaseUrl}/accounts/refresh_token/`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      res = await fetch(invoiceUrl, { credentials: 'include' });
    }
  }

  if (!res.ok) {
    throw new Error('Failed to download invoice');
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `invoice_${orderNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}
