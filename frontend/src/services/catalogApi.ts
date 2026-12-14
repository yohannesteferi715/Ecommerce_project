import { baseApi } from './baseApi';
import type { Deal, PaginatedDealsResponse } from '@/types/deals';
import type {
  Category,
  CreateReviewRequest,
  HeroBanner,
  PaginatedResponse,
  ProductDetail,
  ProductListItem,
  ProductQueryParams,
  ProductReview,
  RatingSummaryResponse,
  ReviewEligibilityResponse,
  ReviewListQueryParams,
  ReviewVoteRequest,
  ReviewVoteResponse,
  StoreBranding,
  UpdateReviewRequest,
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
    getProductReviews: builder.query<PaginatedResponse<ProductReview>, ReviewListQueryParams>({
      query: ({ productId, ...params }) => ({
        url: `/products/${productId}/reviews/`,
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.results.map(({ id }) => ({ type: 'Review' as const, id })),
              { type: 'Review', id: 'LIST' },
            ]
          : [{ type: 'Review', id: 'LIST' }],
    }),
    getProductRatingSummary: builder.query<RatingSummaryResponse, number>({
      query: (productId) => ({
        url: `/products/${productId}/rating-summary/`,
        method: 'GET',
      }),
      providesTags: (_res, _err, productId) => [{ type: 'Review', id: `SUMMARY-${productId}` }],
    }),
    getProductReviewEligibility: builder.query<ReviewEligibilityResponse, number>({
      query: (productId) => ({
        url: `/products/${productId}/review-eligibility/`,
        method: 'GET',
      }),
      providesTags: (_res, _err, productId) => [{ type: 'Review', id: `ELIGIBILITY-${productId}` }],
    }),
    createProductReview: builder.mutation<ProductReview, CreateReviewRequest>({
      query: ({ productId, ...body }) => ({
        url: `/products/${productId}/reviews/`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_res, _err, { productId }) => [
        { type: 'Review', id: 'LIST' },
        { type: 'Review', id: `SUMMARY-${productId}` },
        { type: 'Review', id: `ELIGIBILITY-${productId}` },
        'Product',
      ],
    }),
    updateProductReview: builder.mutation<ProductReview, UpdateReviewRequest>({
      query: ({ reviewId, ...body }) => ({
        url: `/products/my-reviews/${reviewId}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { reviewId }) => [
        { type: 'Review', id: reviewId },
        { type: 'Review', id: 'LIST' },
        'Review',
        'Product',
      ],
    }),
    deleteProductReview: builder.mutation<void, number>({
      query: (reviewId) => ({
        url: `/products/my-reviews/${reviewId}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Review', 'Product'],
    }),
    voteOnReview: builder.mutation<ReviewVoteResponse, ReviewVoteRequest>({
      query: ({ reviewId, vote_type }) => ({
        url: `/products/reviews/${reviewId}/vote/`,
        method: 'POST',
        body: { vote_type },
      }),
      invalidatesTags: (_res, _err, { reviewId }) => [
        { type: 'Review', id: reviewId },
        { type: 'Review', id: 'LIST' },
      ],
    }),
    removeReviewVote: builder.mutation<ReviewVoteResponse, number>({
      query: (reviewId) => ({
        url: `/products/reviews/${reviewId}/vote/`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, reviewId) => [
        { type: 'Review', id: reviewId },
        { type: 'Review', id: 'LIST' },
      ],
    }),
    getMyReviews: builder.query<PaginatedResponse<ProductReview>, { page?: number } | void>({
      query: (params) => ({
        url: '/products/my-reviews/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: ['Review'],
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
    getDeals: builder.query<
      PaginatedDealsResponse,
      { page?: number; upcoming?: boolean; featured?: boolean; search?: string } | void
    >({
      query: (params) => ({
        url: '/deals/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: ['Deal'],
    }),
    getFeaturedDeals: builder.query<PaginatedDealsResponse, void>({
      query: () => ({
        url: '/deals/featured/',
        method: 'GET',
      }),
      providesTags: ['Deal'],
    }),
    getDealById: builder.query<Deal, number>({
      query: (id) => ({
        url: `/deals/${id}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'Deal', id }],
    }),
    getDealItems: builder.query<PaginatedDealsResponse, { dealId: number; page?: number }>({
      query: ({ dealId, ...params }) => ({
        url: `/deals/${dealId}/items/`,
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: (_result, _error, { dealId }) => [{ type: 'Deal', id: dealId }],
    }),
  }),
});

export const {
  useGetCategoriesQuery,
  useGetCategoryBySlugQuery,
  useGetProductsQuery,
  useGetProductBySlugQuery,
  useGetProductReviewsQuery,
  useGetProductRatingSummaryQuery,
  useGetProductReviewEligibilityQuery,
  useCreateProductReviewMutation,
  useUpdateProductReviewMutation,
  useDeleteProductReviewMutation,
  useVoteOnReviewMutation,
  useRemoveReviewVoteMutation,
  useGetMyReviewsQuery,
  useGetHeroBannersQuery,
  useGetStoreBrandingQuery,
  useGetDealsQuery,
  useGetFeaturedDealsQuery,
  useGetDealByIdQuery,
  useLazyGetDealByIdQuery,
  useGetDealItemsQuery,
} = catalogApi;
