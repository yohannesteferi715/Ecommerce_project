export type DealStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'CANCELLED';

export interface VariantDealSummary {
  id: number;
  sku: string;
  product_id: number;
  product_name: string;
  product_slug: string;
  regular_price: string;
  existing_discount_price: string | null;
  stock: number;
  is_active: boolean;
  image_url: string | null;
  attributes_summary: Array<{
    attribute: string;
    value: string;
  }>;
}

export interface DealItem {
  id: number;
  deal_id: number;
  variant_id: number;
  variant: VariantDealSummary;
  deal_price: string;
  quantity_limit: number | null;
  quantity_sold: number;
  remaining_quantity: number | null;
  discount_percentage: number;
  is_sold_out: boolean;
  is_available: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Deal {
  id: number;
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  status?: DealStatus;
  dynamic_status: DealStatus;
  is_featured: boolean;
  item_count: number;
  sample_items?: DealItem[];
  items?: DealItem[];
  total_sold?: number;
  created_by_email?: string;
  created_at: string;
  updated_at?: string;
}

export interface PaginatedDealsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Deal[];
}

export interface CreateDealInput {
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  status?: DealStatus;
  is_featured?: boolean;
}

export interface UpdateDealInput extends Partial<CreateDealInput> {
  id: number;
}

export interface CreateDealItemInput {
  deal_id: number;
  variant_id: number;
  deal_price: string;
  quantity_limit?: number | null;
}

export interface UpdateDealItemInput {
  deal_id: number;
  item_id: number;
  deal_price: string;
  quantity_limit?: number | null;
}
