import type { ProductListItem } from './catalog';
import type { FulfillmentStatus, OrderStatus, PaymentStatus } from './orders';

export type KnowledgeDocumentType = 'pdf' | 'txt' | 'markdown' | 'manual_faq';
export type KnowledgeProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';
export type AssistantMode = 'faq' | 'orders' | 'search';

export interface KnowledgeDocumentChunk {
  id: string;
  version: number;
  chunk_index: number;
  section_identifier: string;
  content: string;
  category: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface KnowledgeDocument {
  id: string;
  document_id: string;
  title: string;
  document_type: KnowledgeDocumentType;
  category: string;
  original_filename: string;
  version: number;
  is_active: boolean;
  processing_status: KnowledgeProcessingStatus;
  processing_error: string;
  chunk_count: number;
  uploaded_by_email: string | null;
  created_at: string;
  updated_at: string;
  raw_content?: string;
  content_hash?: string;
  metadata?: Record<string, unknown>;
  chunks?: KnowledgeDocumentChunk[];
}

export interface KnowledgeDocumentQueryParams {
  category?: string;
  document_type?: string;
  is_active?: string;
  processing_status?: string;
  search?: string;
}

export interface SourceReference {
  ref_id: string;
  document_id: string;
  title: string;
  section_identifier: string;
  chunk_id: string;
  category?: string;
  similarity?: number;
  excerpt: string;
}

export interface ToolExecutionSummary {
  tool_name: string;
  label: string;
  arguments?: Record<string, string>;
  status: 'success' | 'not_found' | 'error';
  duration_ms?: number;
  summary?: string;
}

export interface AIOrderCardItem {
  product_name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface AIOrderCardData {
  order_id: string;
  order_uuid: string;
  order_date?: string;
  order_status?: OrderStatus;
  status?: OrderStatus;
  current_status?: OrderStatus;
  order_status_display?: string;
  status_display?: string;
  current_status_display?: string;
  payment_status?: PaymentStatus;
  payment_status_display?: string;
  shipping_status?: FulfillmentStatus;
  shipping_status_display?: string;
  total_amount?: string;
  currency?: string;
  estimated_delivery_date?: string | null;
  tracking_number?: string | null;
  carrier_name?: string | null;
  tracking_url?: string | null;
  tracking_available?: boolean;
  shipping_message?: string;
  last_updated?: string;
  item_count?: number;
  items?: AIOrderCardItem[];
}

export interface HandoffContacts {
  phones: string[];
  emails: string[];
}

export interface HandoffInfo {
  required: boolean;
  reason: string | null;
  contacts: HandoffContacts | null;
}

export interface AIMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceReference[];
  tool_executions?: ToolExecutionSummary[];
  structured_data?: {
    orders?: AIOrderCardData[];
    products?: Array<ProductListItem & { price?: number | null; in_stock?: boolean }>;
  };
  handoff?: HandoffInfo | null;
  created_at: string;
}

export interface AIConversationSummary {
  id: string;
  assistant_type: AssistantMode | 'general';
  title: string;
  message_count: number;
  last_message_preview: string;
  created_at: string;
  updated_at: string;
}

export interface AIConversationDetail {
  id: string;
  assistant_type: AssistantMode | 'general';
  title: string;
  messages: AIMessageItem[];
  created_at: string;
  updated_at: string;
}

export interface FAQChatRequest {
  message: string;
  conversation_id?: string | null;
  category?: string;
  document_type?: KnowledgeDocumentType;
}

export interface FAQChatResponse {
  conversation_id: string;
  message_id: string;
  message: string;
  sources: SourceReference[];
  handoff: HandoffInfo;
  has_conflict?: boolean;
  insufficient_info?: boolean;
}

export interface OrderChatRequest {
  message: string;
  conversation_id?: string | null;
}

export interface OrderChatResponse {
  conversation_id: string;
  message_id: string;
  message: string;
  sources: SourceReference[];
  tool_executions: ToolExecutionSummary[];
  orders: AIOrderCardData[];
  handoff: HandoffInfo;
  fallback?: {
    orders_url: string;
    message?: string;
  };
}

export interface AISearchRequest {
  message: string;
}

export interface AISearchResponse {
  message: string;
  products: Array<ProductListItem & { price?: number | null; in_stock?: boolean }>;
  handoff: HandoffInfo;
}

export interface UnifiedChatRequest {
  message: string;
  conversation_id?: string | null;
}

export interface UnifiedChatResponse {
  conversation_id: string | null;
  message_id: string | null;
  message: string;
  sources: SourceReference[];
  tool_executions: ToolExecutionSummary[];
  orders: AIOrderCardData[];
  products: Array<ProductListItem & { price?: number | null; in_stock?: boolean }>;
  handoff: HandoffInfo;
}

export interface AIHealthStatus {
  configured: boolean;
  key_format_valid: boolean;
  llm_model: string;
  embedding_model: string;
  ready_documents_count: number;
  llm_connected?: boolean;
  embedding_connected?: boolean;
  error?: string | null;
}
