import { baseApi } from './baseApi';
import type {
  CurrentUserResponse,
  GoogleLoginRequest,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  RegisterRequest,
  RegisterResponse,
} from '@/types/auth';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation<RegisterResponse, RegisterRequest>({
      query: (credentials) => ({
        url: '/accounts/register/',
        method: 'POST',
        body: credentials,
      }),
      invalidatesTags: ['Auth', 'Cart', 'Order'],
    }),
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (credentials) => ({
        url: '/accounts/login/',
        method: 'POST',
        body: credentials,
      }),
      invalidatesTags: ['Auth', 'Cart', 'Order'],
    }),
    googleLogin: builder.mutation<LoginResponse, GoogleLoginRequest>({
      query: (credentials) => ({
        url: '/accounts/google-login/',
        method: 'POST',
        body: credentials,
      }),
      invalidatesTags: ['Auth', 'Cart', 'Order'],
    }),
    getCurrentUser: builder.query<CurrentUserResponse, void>({
      query: () => ({
        url: '/accounts/current_user/',
        method: 'GET',
      }),
      providesTags: ['Auth'],
    }),
    refreshToken: builder.mutation<MessageResponse, void>({
      query: () => ({
        url: '/accounts/refresh_token/',
        method: 'POST',
      }),
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<MessageResponse, void>({
      query: () => ({
        url: '/accounts/logout/',
        method: 'POST',
      }),
      invalidatesTags: ['Auth', 'Cart', 'Order'],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useGoogleLoginMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useRefreshTokenMutation,
  useLogoutMutation,
} = authApi;
