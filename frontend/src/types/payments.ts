export type PaymentStatus =
  | 'pending'
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'INCOMPLETE'
  | 'BLOCKED'
  | 'AUTH_NEEDED'
  | string;

export interface Payment {
  id: string;
  order: string;
  order_id?: string;
  order_number: string;
  order_status?: string;
  order_payment_status?: string;
  merchant_reference: string;
  chapa_reference: string | null;
  amount: string;
  amount_in_cents?: number;
  currency: string;
  status: PaymentStatus;
  checkout_url: string | null;
  paid_at: string | null;
  payment_method: string | null;
  environment?: string;
  created_at: string;
  updated_at: string;
}

export interface InitializePaymentRequest {
  order_id: string;
  return_url?: string;
  callback_url?: string;
}

export interface InitializePaymentData {
  payment_id: string;
  merchant_reference: string;
  checkout_url: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
}

export interface InitializePaymentResponse {
  success: boolean;
  message: string;
  data: InitializePaymentData;
}

export interface PaymentDetailResponse {
  success: boolean;
  data: Payment;
}
