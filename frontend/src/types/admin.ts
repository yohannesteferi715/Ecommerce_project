import type { OrderStatus, FulfillmentStatus, OrderSummaryItem } from './orders';

export interface CustomerActivityOverview {
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  pending_orders: number;
  confirmed_orders: number;
  paid_orders?: number;
  total_spent: string | number;
  pending_amount?: string | number;
  currency: string;
  last_order_at: string | null;
  reviews_count?: number;
  active_cart_items?: number;
}

export interface CustomerRecentOrder {
  id: string;
  order_number: string;
  created_at: string;
  status: OrderStatus;
  payment_status: string;
  fulfillment_status: string;
  total: string;
  currency: string;
  item_count: number;
}

export interface CustomerDetailActivity {
  user: AdminUser;
  stats: CustomerActivityOverview & {
    cancellation_rate: number;
    avg_order_value: string | number;
  };
  recent_orders: CustomerRecentOrder[];
}

export interface CreateStaffInput {
  email: string;
  full_name: string;
  password: string;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface UpdateUserRoleInput {
  userId: number;
  is_staff?: boolean;
  is_superuser?: boolean;
  is_active?: boolean;
  full_name?: string;
}

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  last_login: string | null;
  activity?: CustomerActivityOverview;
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
