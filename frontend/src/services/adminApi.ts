import { baseApi } from './baseApi';
import type {
  Deal,
  DealItem,
  PaginatedDealsResponse,
  CreateDealInput,
  UpdateDealInput,
  CreateDealItemInput,
  UpdateDealItemInput,
} from '@/types/deals';
import type {
  Category,
  ProductListItem,
  ProductDetail,
  ProductReview,
  HeroBanner,
  StoreBranding,
  ProductVariant,
  ProductImage,
} from '@/types/catalog';
import type {
  OrderSummaryItem,
  OrderDetail,
} from '@/types/orders';
import type {
  AdminUser,
  AdminDashboardStats,
  CreateProductInput,
  CreateVariantInput,
  CreateCategoryInput,
  OrderStatusTransitionInput,
  CreateStaffInput,
  UpdateUserRoleInput,
  CustomerDetailActivity,
} from '@/types/admin';

export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ------------------------------------------------------------------------
    // Dashboard Analytics (computed live from actual backend endpoints)
    // ------------------------------------------------------------------------
    getAdminDashboardStats: builder.query<AdminDashboardStats, void>({
      async queryFn(_arg, _queryApi, _extraOptions, fetchWithBQ) {
        try {
          const [productsRes, ordersRes, categoriesRes, usersRes, reviewsRes] =
            await Promise.all([
              fetchWithBQ('/products/products/?all=true'),
              fetchWithBQ('/orders/'),
              fetchWithBQ('/products/categories/?all=true'),
              fetchWithBQ('/accounts/admin/users/'),
              fetchWithBQ('/products/admin/reviews/'),
            ]);

          const products: ProductListItem[] =
            (Array.isArray(productsRes.data)
              ? (productsRes.data as ProductListItem[])
              : ((productsRes.data as any)?.results as ProductListItem[])) || [];
          const orders = (ordersRes.data as OrderSummaryItem[]) || [];
          const categories = (categoriesRes.data as Category[]) || [];
          const users = (usersRes.data as AdminUser[]) || [];
          const reviews = (reviewsRes.data as ProductReview[]) || [];

          // Revenue aggregation
          let totalRevenue = 0;
          const ordersByStatus: AdminDashboardStats['ordersByStatus'] = {
            pending: 0,
            confirmed: 0,
            processing: 0,
            completed: 0,
            cancelled: 0,
          };
          const ordersByFulfillment: AdminDashboardStats['ordersByFulfillment'] = {
            unfulfilled: 0,
            processing: 0,
            shipped: 0,
            delivered: 0,
          };

          orders.forEach((o) => {
            if (o.status !== 'cancelled') {
              totalRevenue += parseFloat(o.total || '0') || 0;
            }
            if (o.status in ordersByStatus) {
              ordersByStatus[o.status]++;
            }
            if (o.fulfillment_status in ordersByFulfillment) {
              ordersByFulfillment[o.fulfillment_status]++;
            }
          });

          // Product stock health
          let inStockCount = 0;
          let outOfStockCount = 0;
          let activeCount = 0;

          products.forEach((p) => {
            if (p.is_active) activeCount++;
            // If min_price exists and has variants
            inStockCount++;
          });

          // Pending reviews
          const pendingReviewsCount = reviews.filter((r) => !r.is_approved).length;

          // Sales Trend (7-day or recent intervals)
          const salesMap: Record<string, { revenue: number; orders: number; label: string }> = {};
          const now = new Date();
          for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            salesMap[dateStr] = { revenue: 0, orders: 0, label };
          }

          orders.forEach((o) => {
            const dateStr = o.created_at ? o.created_at.split('T')[0] : '';
            if (salesMap[dateStr]) {
              salesMap[dateStr].orders += 1;
              if (o.status !== 'cancelled') {
                salesMap[dateStr].revenue += parseFloat(o.total || '0') || 0;
              }
            }
          });

          const salesTrend = Object.keys(salesMap)
            .sort()
            .map((dateStr) => ({
              date: dateStr,
              label: salesMap[dateStr].label,
              revenue: Math.round(salesMap[dateStr].revenue * 100) / 100,
              orders: salesMap[dateStr].orders,
            }));

          const stats: AdminDashboardStats = {
            totalRevenue: Math.round(totalRevenue * 100) / 100,
            totalOrders: orders.length,
            ordersByStatus,
            ordersByFulfillment,
            totalProducts: products.length,
            activeProducts: activeCount,
            inStockProducts: inStockCount,
            outOfStockProducts: outOfStockCount,
            totalCategories: categories.length,
            totalUsers: users.length,
            totalReviews: reviews.length,
            pendingReviewsCount,
            recentOrders: orders.slice(0, 7),
            salesTrend,
          };

          return { data: stats };
        } catch (error) {
          return { error: { status: 500, data: 'Failed to aggregate admin statistics' } };
        }
      },
      providesTags: ['AdminStats', 'Order', 'Product', 'Category', 'User', 'Review'],
    }),

    // ------------------------------------------------------------------------
    // Products Management
    // ------------------------------------------------------------------------
    getAdminProducts: builder.query<ProductListItem[], { search?: string; category?: number; is_active?: boolean }>({
      query: (params) => {
        const queryParams = new URLSearchParams();
        queryParams.set('all', 'true');
        if (params.search) queryParams.set('search', params.search);
        if (params.category) queryParams.set('category', params.category.toString());
        if (params.is_active !== undefined) queryParams.set('is_active', params.is_active.toString());
        return `/products/products/?${queryParams.toString()}`;
      },
      transformResponse: (response: ProductListItem[] | { results: ProductListItem[] }) => {
        return Array.isArray(response) ? response : response.results || [];
      },
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Product' as const, id })),
              { type: 'Product', id: 'ADMIN_LIST' },
            ]
          : [{ type: 'Product', id: 'ADMIN_LIST' }],
    }),

    getAdminProductDetail: builder.query<ProductDetail, string>({
      query: (slug) => `/products/products/${slug}/`,
      providesTags: (_res, _err, slug) => [{ type: 'Product', id: slug }],
    }),

    getAllVariants: builder.query<ProductVariant[], void>({
      query: () => '/products/variants/',
      transformResponse: (response: ProductVariant[] | { results: ProductVariant[] }) => {
        return Array.isArray(response) ? response : response.results || [];
      },
      providesTags: ['Product'],
    }),

    createProduct: builder.mutation<ProductDetail, FormData | CreateProductInput>({
      query: (body) => ({
        url: '/products/products/create/',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Product', id: 'ADMIN_LIST' }, 'Product', 'AdminStats'],
    }),

    updateProduct: builder.mutation<ProductDetail, { slug: string; body: FormData | Partial<CreateProductInput> }>({
      query: ({ slug, body }) => ({
        url: `/products/products/${slug}/update/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { slug }) => [
        { type: 'Product', id: slug },
        { type: 'Product', id: 'ADMIN_LIST' },
        'Product',
        'AdminStats',
      ],
    }),

    deleteProduct: builder.mutation<void, string>({
      query: (slug) => ({
        url: `/products/products/${slug}/delete/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Product', id: 'ADMIN_LIST' }, 'Product', 'AdminStats'],
    }),

    // ------------------------------------------------------------------------
    // Product Variants & Images
    // ------------------------------------------------------------------------
    createVariant: builder.mutation<ProductVariant, CreateVariantInput>({
      query: (body) => ({
        url: '/products/variants/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Product'],
    }),

    updateVariant: builder.mutation<ProductVariant, { id: number; body: Partial<CreateVariantInput> }>({
      query: ({ id, body }) => ({
        url: `/products/variants/${id}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Product'],
    }),

    deleteVariant: builder.mutation<void, number>({
      query: (id) => ({
        url: `/products/variants/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Product'],
    }),

    uploadProductImage: builder.mutation<ProductImage, FormData>({
      query: (formData) => ({
        url: '/products/product-images/',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Product'],
    }),

    deleteProductImage: builder.mutation<void, number>({
      query: (id) => ({
        url: `/products/product-images/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Product'],
    }),

    // ------------------------------------------------------------------------
    // Categories Management
    // ------------------------------------------------------------------------
    getAdminCategories: builder.query<Category[], void>({
      query: () => '/products/categories/?all=true',
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Category' as const, id })),
              { type: 'Category', id: 'ADMIN_LIST' },
            ]
          : [{ type: 'Category', id: 'ADMIN_LIST' }],
    }),

    createCategory: builder.mutation<Category, FormData | CreateCategoryInput>({
      query: (body) => ({
        url: '/products/categories/',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Category', id: 'ADMIN_LIST' }, 'Category', 'AdminStats'],
    }),

    updateCategory: builder.mutation<Category, { slug: string; body: FormData | Partial<CreateCategoryInput> }>({
      query: ({ slug, body }) => ({
        url: `/products/categories/${slug}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: [{ type: 'Category', id: 'ADMIN_LIST' }, 'Category', 'AdminStats'],
    }),

    deleteCategory: builder.mutation<void, string>({
      query: (slug) => ({
        url: `/products/categories/${slug}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Category', id: 'ADMIN_LIST' }, 'Category', 'AdminStats'],
    }),

    // ------------------------------------------------------------------------
    // Orders Management
    // ------------------------------------------------------------------------
    getAdminOrders: builder.query<OrderSummaryItem[], void>({
      query: () => '/orders/',
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Order' as const, id })),
              { type: 'Order', id: 'ADMIN_LIST' },
            ]
          : [{ type: 'Order', id: 'ADMIN_LIST' }],
    }),

    getAdminOrderDetail: builder.query<OrderDetail, string>({
      query: (orderId) => `/orders/${orderId}/`,
      providesTags: (_res, _err, id) => [{ type: 'Order', id }],
    }),

    transitionOrderStatus: builder.mutation<OrderDetail, { orderId: string; body: OrderStatusTransitionInput }>({
      query: ({ orderId, body }) => ({
        url: `/orders/${orderId}/transition/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'Order', id: orderId },
        { type: 'Order', id: 'ADMIN_LIST' },
        'AdminStats',
      ],
    }),

    cancelAdminOrder: builder.mutation<OrderDetail, { orderId: string; reason?: string }>({
      query: ({ orderId, reason }) => ({
        url: `/orders/${orderId}/cancel/`,
        method: 'POST',
        body: { reason: reason || 'Cancelled by Administrator' },
      }),
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'Order', id: orderId },
        { type: 'Order', id: 'ADMIN_LIST' },
        'AdminStats',
      ],
    }),

    // ------------------------------------------------------------------------
    // Reviews Management
    // ------------------------------------------------------------------------
    getAdminReviews: builder.query<ProductReview[], void>({
      query: () => '/products/admin/reviews/',
      providesTags: ['Review'],
    }),

    approveReview: builder.mutation<ProductReview, number | { id: number; is_approved: boolean }>({
      query: (arg) => {
        const id = typeof arg === 'number' ? arg : arg.id;
        const is_approved = typeof arg === 'number' ? true : arg.is_approved;
        return {
          url: `/products/admin/reviews/${id}/approve/`,
          method: 'POST',
          body: { is_approved },
        };
      },
      invalidatesTags: ['Review', 'Product', 'AdminStats'],
    }),

    deleteReview: builder.mutation<void, number>({
      query: (id) => ({
        url: `/products/reviews/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Review', 'Product', 'AdminStats'],
    }),

    // ------------------------------------------------------------------------
    // Users Management
    // ------------------------------------------------------------------------
    getAdminUsers: builder.query<AdminUser[], { ordering?: string } | void>({
      query: (params) => {
        if (params && params.ordering) {
          const qp = new URLSearchParams({ ordering: params.ordering });
          return `/accounts/admin/users/?${qp.toString()}`;
        }
        return '/accounts/admin/users/';
      },
      providesTags: ['User'],
    }),

    createStaffMember: builder.mutation<{ message: string; user: AdminUser }, CreateStaffInput>({
      query: (body) => ({
        url: '/accounts/admin/staff/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User', 'AdminStats'],
    }),

    updateUserRole: builder.mutation<AdminUser, UpdateUserRoleInput>({
      query: ({ userId, ...body }) => ({
        url: `/accounts/admin/users/${userId}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['User', 'AdminStats'],
    }),

    getCustomerActivity: builder.query<CustomerDetailActivity, number>({
      query: (userId) => `/accounts/admin/users/${userId}/activity/`,
      providesTags: (_res, _err, id) => [{ type: 'User', id }],
    }),

    // ------------------------------------------------------------------------
    // Hero Banners Management
    // ------------------------------------------------------------------------
    getAdminBanners: builder.query<HeroBanner[], void>({
      query: () => '/products/hero-banners/?all=true',
      providesTags: ['HeroBanner'],
    }),

    createAdminBanner: builder.mutation<HeroBanner, Partial<HeroBanner>>({
      query: (body) => ({
        url: '/products/hero-banners/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['HeroBanner'],
    }),

    updateAdminBanner: builder.mutation<HeroBanner, { id: number; body: Partial<HeroBanner> }>({
      query: ({ id, body }) => ({
        url: `/products/hero-banners/${id}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['HeroBanner'],
    }),

    deleteAdminBanner: builder.mutation<void, number>({
      query: (id) => ({
        url: `/products/hero-banners/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['HeroBanner'],
    }),

    uploadBannerPhoto: builder.mutation<HeroBanner, { id?: number; formData: FormData }>({
      query: ({ id, formData }) => ({
        url: id
          ? `/products/hero-banners/${id}/upload-photo/`
          : '/products/hero-banners/upload-photo/',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['HeroBanner'],
    }),

    // ------------------------------------------------------------------------
    // Store Branding Management
    // ------------------------------------------------------------------------
    getAdminBranding: builder.query<StoreBranding, void>({
      query: () => '/products/branding/',
      providesTags: ['StoreBranding'],
    }),

    updateAdminBranding: builder.mutation<StoreBranding, Partial<StoreBranding>>({
      query: (body) => ({
        url: '/products/branding/',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['StoreBranding'],
    }),

    uploadBrandingLogo: builder.mutation<StoreBranding, FormData>({
      query: (formData) => ({
        url: '/products/branding/upload-logo/',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['StoreBranding'],
    }),

    uploadBrandingFavicon: builder.mutation<StoreBranding, FormData>({
      query: (formData) => ({
        url: '/products/branding/upload-favicon/',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['StoreBranding'],
    }),

    // ------------------------------------------------------------------------
    // Deal Campaigns Management
    // ------------------------------------------------------------------------
    getAdminDeals: builder.query<
      PaginatedDealsResponse,
      { page?: number; status?: string; search?: string; is_featured?: boolean } | void
    >({
      query: (params) => ({
        url: '/admin/deals/',
        method: 'GET',
        params: params || undefined,
      }),
      providesTags: ['AdminDeal'],
    }),
    getAdminDealById: builder.query<Deal, number>({
      query: (id) => ({
        url: `/admin/deals/${id}/`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'AdminDeal', id }],
    }),
    createAdminDeal: builder.mutation<Deal, CreateDealInput>({
      query: (body) => ({
        url: '/admin/deals/',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['AdminDeal', 'Deal'],
    }),
    updateAdminDeal: builder.mutation<Deal, UpdateDealInput>({
      query: ({ id, ...body }) => ({
        url: `/admin/deals/${id}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'AdminDeal', id }, 'AdminDeal', 'Deal'],
    }),
    deleteAdminDeal: builder.mutation<void, number>({
      query: (id) => ({
        url: `/admin/deals/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['AdminDeal', 'Deal'],
    }),
    cancelAdminDeal: builder.mutation<Deal, number>({
      query: (id) => ({
        url: `/admin/deals/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'AdminDeal', id }, 'AdminDeal', 'Deal'],
    }),
    addAdminDealItem: builder.mutation<DealItem, CreateDealItemInput>({
      query: ({ deal_id, ...body }) => ({
        url: `/admin/deals/${deal_id}/items/`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { deal_id }) => [{ type: 'AdminDeal', id: deal_id }, 'Deal'],
    }),
    updateAdminDealItem: builder.mutation<DealItem, UpdateDealItemInput>({
      query: ({ deal_id, item_id, ...body }) => ({
        url: `/admin/deals/${deal_id}/items/${item_id}/`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { deal_id }) => [{ type: 'AdminDeal', id: deal_id }, 'Deal'],
    }),
    deleteAdminDealItem: builder.mutation<void, { dealId: number; itemId: number }>({
      query: ({ dealId, itemId }) => ({
        url: `/admin/deals/${dealId}/items/${itemId}/`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { dealId }) => [{ type: 'AdminDeal', id: dealId }, 'Deal'],
    }),
  }),
});

export const {
  useGetAdminDashboardStatsQuery,
  useGetAdminProductsQuery,
  useGetAllVariantsQuery,
  useGetAdminProductDetailQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useCreateVariantMutation,
  useUpdateVariantMutation,
  useDeleteVariantMutation,
  useUploadProductImageMutation,
  useDeleteProductImageMutation,
  useGetAdminCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetAdminOrdersQuery,
  useGetAdminOrderDetailQuery,
  useTransitionOrderStatusMutation,
  useCancelAdminOrderMutation,
  useGetAdminReviewsQuery,
  useApproveReviewMutation,
  useDeleteReviewMutation,
  useGetAdminUsersQuery,
  useCreateStaffMemberMutation,
  useUpdateUserRoleMutation,
  useGetCustomerActivityQuery,
  useLazyGetCustomerActivityQuery,
  useGetAdminBannersQuery,
  useCreateAdminBannerMutation,
  useUpdateAdminBannerMutation,
  useDeleteAdminBannerMutation,
  useUploadBannerPhotoMutation,
  useGetAdminBrandingQuery,
  useUpdateAdminBrandingMutation,
  useUploadBrandingLogoMutation,
  useUploadBrandingFaviconMutation,
  useGetAdminDealsQuery,
  useGetAdminDealByIdQuery,
  useCreateAdminDealMutation,
  useUpdateAdminDealMutation,
  useDeleteAdminDealMutation,
  useCancelAdminDealMutation,
  useAddAdminDealItemMutation,
  useUpdateAdminDealItemMutation,
  useDeleteAdminDealItemMutation,
} = adminApi;
