import { baseApi } from './baseApi';
import type {
  AddItemRequest,
  Cart,
  CartItem,
  SetQuantityRequest,
} from '@/types/cart';

export const cartApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCart: builder.query<Cart, void>({
      query: () => ({
        url: '/cart/',
        method: 'GET',
      }),
      providesTags: ['Cart'],
    }),
    addItem: builder.mutation<CartItem, AddItemRequest>({
      query: (body) => ({
        url: '/cart/items/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Cart'],
    }),
    setQuantity: builder.mutation<CartItem, SetQuantityRequest>({
      query: ({ itemId, quantity }) => ({
        url: `/cart/items/${itemId}/`,
        method: 'PATCH',
        body: { quantity },
      }),
      invalidatesTags: ['Cart'],
    }),
    removeItem: builder.mutation<void, number>({
      query: (itemId) => ({
        url: `/cart/items/${itemId}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Cart'],
    }),
    clearCart: builder.mutation<void, void>({
      query: () => ({
        url: '/cart/clear/',
        method: 'DELETE',
      }),
      invalidatesTags: ['Cart'],
    }),
  }),
});

export const {
  useGetCartQuery,
  useAddItemMutation,
  useSetQuantityMutation,
  useRemoveItemMutation,
  useClearCartMutation,
} = cartApi;
