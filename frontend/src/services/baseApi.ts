import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: apiBaseUrl,
    credentials: 'include',
    prepareHeaders: (headers) => {
      // Add standard headers if needed
      headers.set('Accept', 'application/json');
      return headers;
    },
  }),
  tagTypes: [
    'Auth',
    'Category',
    'Product',
    'Cart',
    'Order',
    'User',
    'Review',
    'HeroBanner',
    'StoreBranding',
    'AdminStats',
    'Payment',
    'Deal',
    'AdminDeal',
  ],
  endpoints: () => ({}),
});
