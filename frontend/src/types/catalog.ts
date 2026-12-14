export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  sort_order: number;
  is_active: boolean;
  featured: boolean;
  parent?: number | null;
  children?: Category[];
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export interface ProductVariantAttribute {
  id: number;
  variant: number;
  attribute: number;
  attribute_name: string;
  value: number;
  value_display: string;
}

export interface ProductImage {
  id: number;
  product: number | null;
  variant: number | null;
  image: string;
  alt_text: string;
  is_featured: boolean;
  sort_order: number;
}

export interface ProductVariant {
  id: number;
  product: number;
  sku: string;
  price: string;
  discount_price: string | null;
  current_price: string | number;
  is_on_discount: boolean;
  stock: number;
  in_stock: boolean;
  weight: string | null;
  dimensions: string | null;
  is_active: boolean;
  variant_attributes: ProductVariantAttribute[];
  images: ProductImage[];
  discount_start: string | null;
  discount_end: string | null;
  applied_promotion?: 'deal' | 'variant_discount' | 'regular';
  deal_info?: {
    deal_id: number;
    deal_name: string;
    deal_price: string;
    discount_percentage: number;
    remaining_deal_quantity: number | null;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface ProductReview {
  id: number;
  product: number;
  product_name?: string;
  product_slug?: string;
  user: number;
  user_name: string;
  rating: number;
  title?: string;
  comment: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'FLAGGED';
  is_approved: boolean;
  verified_purchase?: boolean;
  helpful_votes?: number;
  unhelpful_votes?: number;
  user_vote?: 'HELPFUL' | 'NOT_HELPFUL' | null;
  created_at: string;
  updated_at: string;
}

export interface ProductListItem {
  id: number;
  name: string;
  slug: string;
  category: number | null;
  category_name: string | null;
  is_active: boolean;
  featured_image_url: string | null;
  views_count: number;
  sales_count: number;
  min_price: string | number | null;
  max_price: string | number | null;
  original_min_price?: string | number | null;
  discount_percentage?: number;
  applied_promotion?: 'deal' | 'variant_discount' | 'regular';
  average_rating: number | null;
  created_at: string;
}

export interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: number | null;
  category_detail: Category | null;
  is_active: boolean;
  featured_image: string | null;
  featured_image_url: string | null;
  views_count: number;
  sales_count: number;
  tags: number[];
  tags_detail: Tag[];
  variants: ProductVariant[];
  images: ProductImage[];
  reviews: ProductReview[];
  average_rating: number | null;
  total_reviews: number;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ProductQueryParams {
  category?: number;
  tags?: number;
  search?: string;
  ordering?:
    | 'created_at'
    | '-created_at'
    | 'views_count'
    | '-views_count'
    | 'sales_count'
    | '-sales_count';
  min_price?: number | string;
  max_price?: number | string;
  attribute?: string;
  on_sale?: 'true' | 'false';
  in_stock?: 'true' | 'false';
  page?: number;
  page_size?: number;
}

export interface CreateReviewRequest {
  productId: number;
  rating: number;
  title: string;
  comment: string;
}

export interface UpdateReviewRequest {
  reviewId: number;
  rating?: number;
  title?: string;
  comment?: string;
}

export type ReviewVoteType = 'HELPFUL' | 'NOT_HELPFUL';

export interface ReviewVoteRequest {
  reviewId: number;
  vote_type: ReviewVoteType;
}

export interface ReviewVoteResponse {
  message: string;
  vote_type?: ReviewVoteType;
  helpful_votes: number;
  unhelpful_votes: number;
  user_vote: ReviewVoteType | null;
}

export interface RatingSummaryResponse {
  average_rating: number;
  total_reviews: number;
  rating_distribution: Record<string, number>;
  rating_percentages: Record<string, number>;
}

export interface ReviewEligibilityResponse {
  can_review: boolean;
  reason: 'AUTHENTICATION_REQUIRED' | 'NOT_PURCHASED' | 'ORDER_IN_PROGRESS' | 'ALREADY_REVIEWED' | 'PRODUCT_UNAVAILABLE' | null;
  message: string;
  existing_review_id: number | null;
  existing_review?: {
    id: number;
    rating: number;
    title: string;
    comment: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'FLAGGED';
    created_at: string;
  } | null;
}

export interface ReviewListQueryParams {
  productId: number;
  page?: number;
  page_size?: number;
  rating?: number;
  ordering?: 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating' | 'most_helpful';
}

export interface HeroBanner {
  id: number;
  title: string;
  subtitle: string;
  tag: string;
  price_note: string;
  image: string | null;
  image_url: string;
  category: number | null;
  category_name?: string | null;
  category_slug?: string | null;
  link_url?: string;
  target_url: string;
  accent_glow: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreBranding {
  id: number;
  name: string;
  tagline: string;
  logo: string | null;
  logo_url: string;
  favicon: string | null;
  favicon_url: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}


