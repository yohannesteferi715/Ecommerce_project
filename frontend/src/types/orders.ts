export interface ShippingAddress {
  full_name: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postal_code: string;
  country: string;
  phone?: string;
}

export interface CheckoutRequest {
  idempotency_key: string;
  cart_id?: number;
  shipping_address: ShippingAddress;
}

export interface OrderItem {
  id: string;
  variant: number | null;
  product_name: string;
  sku: string;
  variant_attributes: unknown[];
  unit_price: string;
  quantity: number;
  line_total: string;
  image_url?: string | null;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded';

export type FulfillmentStatus =
  | 'unfulfilled'
  | 'processing'
  | 'shipped'
  | 'delivered';

export interface OrderSummaryItem {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  subtotal: string;
  shipping_fee: string;
  discount_amount: string;
  tax_amount: string;
  total: string;
  currency: string;
  item_count: number;
  items_summary?: Array<{
    id: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    line_total: string;
  }>;
  is_archived: boolean;
  archived_at?: string | null;
  invoice_number?: string;
  tracking_number?: string;
  carrier_name?: string;
  tracking_url?: string;
  estimated_delivery_date?: string | null;
  is_cancellable: boolean;
  is_return_eligible: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderReturnRequest {
  id: string;
  reason: 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other';
  reason_display: string;
  details?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REFUNDED';
  status_display: string;
  refund_amount?: string | null;
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface OrderDetail extends OrderSummaryItem {
  shipping_address: ShippingAddress;
  cancellation_reason?: string;
  cancelled_at?: string | null;
  items: OrderItem[];
  return_requests?: OrderReturnRequest[];
}

export interface OrderSummaryStats {
  total_orders: number;
  pending_orders: number;
  in_transit_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  archived_orders: number;
}

export interface ReorderResult {
  added_items: Array<{
    variant_id: number;
    product_name: string;
    quantity: number;
    unit_price: string;
  }>;
  unavailable_items: Array<{
    product_name: string;
    sku: string;
    reason: string;
  }>;
  cart_item_count: number;
  message: string;
}

export interface OrderFilterParams {
  search?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  sort?: 'newest' | 'oldest' | 'total_desc' | 'total_asc';
  archived?: 'false' | 'true' | 'all';
  page?: number;
  page_size?: number;
}

export interface PaginatedOrdersResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: OrderSummaryItem[];
}

export interface CancelOrderRequest {
  orderId: string;
  reason?: string;
}
