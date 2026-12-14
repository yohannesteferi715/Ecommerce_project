import { baseApi } from './baseApi';
import type {
  ConfirmPasswordResetRequest,
  CurrentUserResponse,
  GoogleLoginRequest,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  PasswordResetRequest,
  RegisterRequest,
  RegisterResponse,
  ValidateResetTokenRequest,
  ValidateResetTokenResponse,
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

    requestPasswordReset: builder.mutation<MessageResponse, PasswordResetRequest>({
      query: (body) => ({
        url: '/auth/password-reset/',
        method: 'POST',
        body,
      }),
    }),

    validateResetToken: builder.mutation<ValidateResetTokenResponse, ValidateResetTokenRequest>({
      query: (body) => ({
        url: '/auth/password-reset/validate/',
        method: 'POST',
        body,
      }),
    }),

    confirmPasswordReset: builder.mutation<MessageResponse, ConfirmPasswordResetRequest>({
      query: (body) => ({
        url: '/auth/password-reset/confirm/',
        method: 'POST',
        body,
      }),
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
  useRequestPasswordResetMutation,
  useValidateResetTokenMutation,
  useConfirmPasswordResetMutation,
} = authApi;
