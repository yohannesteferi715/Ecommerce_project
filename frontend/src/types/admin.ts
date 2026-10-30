import type { OrderStatus, FulfillmentStatus, OrderSummaryItem } from './orders';

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  last_login: string | null;
}

export interface AdminDashboardStats {
  totalRevenue: number;
  totalOrders: number;
  ordersByStatus: Record<OrderStatus, number>;
  ordersByFulfillment: Record<FulfillmentStatus, number>;
  totalProducts: number;
  activeProducts: number;
  inStockProducts: number;
  outOfStockProducts: number;
  totalCategories: number;
  totalUsers: number;
  totalReviews: number;
  pendingReviewsCount: number;
  recentOrders: OrderSummaryItem[];
  salesTrend: Array<{ date: string; label: string; revenue: number; orders: number }>;
}

export interface CreateProductInput {
  name: string;
  slug?: string;
  description?: string;
  category?: number | null;
  is_active?: boolean;
  tags?: number[];
}

export interface CreateVariantInput {
  product: number;
  sku: string;
  price: string | number;
  discount_price?: string | number | null;
  stock: number;
  weight?: string | number | null;
  dimensions?: string | null;
  is_active?: boolean;
  discount_start?: string | null;
  discount_end?: string | null;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  parent?: number | null;
  is_active?: boolean;
  featured?: boolean;
  sort_order?: number;
}

export interface OrderStatusTransitionInput {
  status?: OrderStatus;
  fulfillment_status?: FulfillmentStatus;
}
