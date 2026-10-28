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
  created_at: string;
  updated_at: string;
}

export interface OrderDetail extends OrderSummaryItem {
  shipping_address: ShippingAddress;
  cancellation_reason?: string;
  cancelled_at?: string | null;
  items: OrderItem[];
}

export interface CancelOrderRequest {
  orderId: string;
  reason?: string;
}
