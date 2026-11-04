import { baseApi } from './baseApi';
import type {
  InitializePaymentRequest,
  InitializePaymentResponse,
  PaymentDetailResponse,
} from '@/types/payments';

export const paymentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    initializePayment: builder.mutation<InitializePaymentResponse, InitializePaymentRequest>({
      query: (body) => ({
        url: '/payments/initialize/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Payment', 'Order'],
    }),

    getPaymentByReference: builder.query<PaymentDetailResponse, string>({
      query: (merchantReference) => ({
        url: `/payments/by-reference/${merchantReference}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, ref) => [{ type: 'Payment', id: ref }],
    }),

    getPaymentStatus: builder.query<PaymentDetailResponse, { id: string; verify?: boolean }>({
      query: ({ id, verify }) => ({
        url: `/payments/${id}/status/${verify ? '?verify=true' : ''}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, { id }) => [{ type: 'Payment', id }],
    }),

    verifyPayment: builder.mutation<PaymentDetailResponse, string>({
      query: (paymentId) => ({
        url: `/payments/${paymentId}/verify/`,
        method: 'POST',
      }),
      invalidatesTags: ['Payment', 'Order'],
    }),
  }),
});

export const {
  useInitializePaymentMutation,
  useGetPaymentByReferenceQuery,
  useGetPaymentStatusQuery,
  useVerifyPaymentMutation,
} = paymentsApi;
