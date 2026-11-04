import { baseApi } from './baseApi';
import type {
  Category,
  CreateReviewRequest,
  HeroBanner,
  PaginatedResponse,
  ProductDetail,
  ProductListItem,
  ProductQueryParams,
  ProductReview,
  StoreBranding,
} from '@/types/catalog';

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCategories: builder.query<Category[], { search?: string } | void>({
      query: (params) => ({
        url: '/products/categories/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: ['Category'],
    }),
    getCategoryBySlug: builder.query<Category, string>({
      query: (slug) => ({
        url: `/products/categories/${slug}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, slug) => [{ type: 'Category', id: slug }],
    }),
    getProducts: builder.query<PaginatedResponse<ProductListItem>, ProductQueryParams | void>({
      query: (params) => ({
        url: '/products/products/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: ['Product'],
    }),
    getProductBySlug: builder.query<ProductDetail, string>({
      query: (slug) => ({
        url: `/products/products/${slug}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, slug) => [{ type: 'Product', id: slug }],
    }),
    createProductReview: builder.mutation<ProductReview, CreateReviewRequest>({
      query: ({ productId, ...body }) => ({
        url: `/products/products/${productId}/reviews/`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Product'],
    }),
    getHeroBanners: builder.query<HeroBanner[], void>({
      query: () => ({
        url: '/products/hero-banners/',
        method: 'GET',
      }),
      providesTags: ['Category'],
    }),
    getStoreBranding: builder.query<StoreBranding, void>({
      query: () => ({
        url: '/products/branding/',
        method: 'GET',
      }),
    }),
  }),
});

export const {
  useGetCategoriesQuery,
  useGetCategoryBySlugQuery,
  useGetProductsQuery,
  useGetProductBySlugQuery,
  useCreateProductReviewMutation,
  useGetHeroBannersQuery,
  useGetStoreBrandingQuery,
} = catalogApi;
