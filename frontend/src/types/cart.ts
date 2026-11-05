export interface ItemAvailability {
  is_active: boolean;
  in_stock: boolean;
  stock: number;
  available: boolean;
}

export interface CartVariantSummary {
  id: number;
  sku: string;
  product_id: number;
  product_name: string;
  price: string;
  discount_price: string | null;
}

export interface CartItem {
  id: number;
  variant: CartVariantSummary;
  quantity: number;
  unit_price: string;
  line_total: string;
  applied_promotion?: 'deal' | 'variant_discount' | 'regular';
  deal_id?: number | null;
  deal_name?: string | null;
  availability: ItemAvailability;
  added_at: string;
  updated_at: string;
}

export interface Cart {
  id: number | null;
  status: string;
  items: CartItem[];
  subtotal: string;
  item_count: number;
  total_units: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface AddItemRequest {
  variant_id: number;
  quantity: number;
}

export interface SetQuantityRequest {
  itemId: number;
  quantity: number;
}
