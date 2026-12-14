import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { clearCredentials } from '@/store/slices/authSlice';

export const apiBaseUrl = (() => { const raw = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''); return raw.endsWith('/api') ? raw : `${raw}/api`; })();

const rawBaseQuery = fetchBaseQuery({
  baseUrl: apiBaseUrl,
  credentials: 'include',
  prepareHeaders: (headers) => {
    headers.set('Accept', 'application/json');
    return headers;
  },
});

const AUTH_NO_REFRESH_PATHS = new Set([
  '/accounts/login/',
  '/accounts/register/',
  '/accounts/google-login/',
  '/accounts/refresh_token/',
  '/accounts/logout/',
  '/accounts/password-reset/',
  '/accounts/password-reset/validate/',
  '/accounts/password-reset/confirm/',
  '/auth/password-reset/',
  '/auth/password-reset/validate/',
  '/auth/password-reset/confirm/',
]);

let refreshPromise: Promise<boolean> | null = null;

const refreshAccessToken = async (
  api: Parameters<BaseQueryFn>[1],
  extraOptions: Parameters<BaseQueryFn>[2]
): Promise<boolean> => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await rawBaseQuery(
          { url: '/accounts/refresh_token/', method: 'POST' },
          api,
          extraOptions
        );
        return !res.error;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
};

const TRANSIENT_HTTP_STATUSES = new Set([500, 502, 503, 504]);

const isTransientGetError = (
  args: string | FetchArgs,
  error: FetchBaseQueryError | undefined
): boolean => {
  if (!error) return false;
  const method = (typeof args === 'string' ? 'GET' : args.method || 'GET').toUpperCase();
  if (method !== 'GET') return false;
  return (
    error.status === 'FETCH_ERROR' ||
    error.status === 'TIMEOUT_ERROR' ||
    (typeof error.status === 'number' && TRANSIENT_HTTP_STATUSES.has(error.status))
  );
};

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const requestUrl = typeof args === 'string' ? args : args.url;
  if (
    result.error &&
    result.error.status === 401 &&
    !AUTH_NO_REFRESH_PATHS.has(requestUrl)
  ) {
    const refreshed = await refreshAccessToken(api, extraOptions);
    if (refreshed) {
      result = await rawBaseQuery(args, api, extraOptions);
    } else if (requestUrl !== '/accounts/current_user/') {
      api.dispatch(clearCredentials());
    }
  } else if (isTransientGetError(args, result.error)) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    result = await rawBaseQuery(args, api, extraOptions);
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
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
    'KnowledgeDoc',
    'AIConversation',
  ],
  endpoints: () => ({}),
});
