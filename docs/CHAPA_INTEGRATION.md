# Chapa API v2 Hosted Checkout Payment Integration

This document outlines the architecture, end-to-end payment flows, security controls, webhook implementation, local testing setup, and production checklist for the **Chapa API v2 Hosted Checkout** integration.

---

## 1. Architecture Overview

The payment system is modularized inside a dedicated Django app: `project_apps/payments/`.

```
backend/project_apps/payments/
├── api/
│   ├── serializers.py          # DRF serializers for initialize & detail responses
│   ├── urls.py                 # Endpoint routing under /api/payments/
│   └── views.py                # Initialize, Verify, Reference lookup, Webhook receivers
├── services/
│   ├── chapa.py                # Pure HTTP & crypto client for Chapa API v2
│   └── payment_orchestrator.py # Lifecycle coordinator, DB transaction lock, order sync
├── models.py                   # Payment & WebhookDelivery models
├── exceptions.py               # Typed exception hierarchy
└── tests/
    ├── test_chapa_service.py   # Unit tests for HTTP, cents conversion & HMAC
    ├── test_payment_api.py     # API integration tests for initialize & verify endpoints
    └── test_webhook.py         # Signature validation, replay prevention, order safety
```

### Key Components

1. **`ChapaService` (`services/chapa.py`)**:
   - Encapsulates low-level HTTP calls to Chapa API v2 (`https://api.chapa.global`).
   - Implements **Integer Cents Conversion** using `Decimal` (`100.00 ETB` $\rightarrow$ `10000 cents`).
   - Generates compliant, unique merchant references within 20 characters (`YP` + YYMMDD + 10-hex chars).
   - Validates incoming `X-Chapa-Signature` using `hmac.compare_digest(..., hashlib.sha256)` over raw request bytes.

2. **`PaymentOrchestrator` (`services/payment_orchestrator.py`)**:
   - Manages transactional states with PostgreSQL row-level locks (`SELECT FOR UPDATE`).
   - Initiates payment sessions with timeout handling.
   - Enforces **Server-Side Verification**: Orders are NEVER marked as paid based solely on client query params or unverified redirects.
   - Idempotently transitions orders via `project_apps.orders.services.record_verified_payment_result`.
   - Protects against out-of-order webhooks: delayed failed/cancelled events will **never downgrade an already confirmed/paid order**.

3. **`Payment` and `WebhookDelivery` Models (`models.py`)**:
   - `Payment`: Records UUID, foreign keys to Order and User, merchant reference, chapa reference, amount, currency, status (`pending`, `success`, `failed`, `cancelled`), checkout URL, raw verification response, and payment method (telebirr, cbebirr, card, etc.).
   - `WebhookDelivery`: Tracks raw SHA256 body hash, idempotency checks, signature validity, received payload, headers, and processing status.

---

## 2. API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/payments/initialize/` | Bearer JWT / Session | Initializes a Chapa hosted checkout session for an order |
| `GET` | `/api/payments/<uuid:pk>/status/` | Bearer JWT / Session | Retrieves payment status (optional `?verify=true`) |
| `GET` | `/api/payments/by-reference/<str:merchant_reference>/` | Bearer JWT / Session | Customer return lookup & auto server verification |
| `POST` | `/api/payments/<uuid:pk>/verify/` | Bearer JWT / Session | Manually triggers server-to-server gateway verification |
| `POST` | `/api/payments/chapa/webhook/` | None (HMAC-SHA256 authenticated) | Asynchronous webhook receiver for payment events |

---

## 3. End-to-End Payment Lifecycles

### A. Customer Hosted Checkout Flow

```
Customer              Browser / Frontend           Django Backend                      Chapa API v2
   |                          |                          |                                  |
   | 1. Selects "Chapa"       |                          |                                  |
   |    and Clicks Place Order|                          |                                  |
   |------------------------->| 2. POST /api/checkout/   |                                  |
   |                          |------------------------->| (Creates Order & reserves stock) |
   |                          |                          |                                  |
   |                          | 3. POST /api/payments/   |                                  |
   |                          |    initialize/           |                                  |
   |                          |------------------------->| 4. POST /v2/payments/hosted      |
   |                          |                          |--------------------------------->|
   |                          |                          |    (amount in cents, ref <= 20)  |
   |                          |                          |<---------------------------------|
   |                          |                          |    Returns checkout_url          |
   |                          |<-------------------------|                                  |
   |                          |    checkout_url returned |                                  |
   | 5. Redirected to Chapa   |                          |                                  |
   |<-------------------------|                          |                                  |
   |                                                     |                                  |
   | 6. Pays on Chapa hosted page (Telebirr, CBE, Card)  |                                  |
   |--------------------------------------------------------------------------------------->|
   |                                                                                        |
   | 7. Redirected back to /payment/return?merchant_reference=...                           |
   |<---------------------------------------------------------------------------------------|
   |                          |                                                             |
   |                          | 8. GET /api/payments/by-reference/{ref}/                    |
   |                          |------------------------------------>| 9. GET /v2/payments/  |
   |                          |                                     |    {ref}/verify       |
   |                          |                                     |---------------------->|
   |                          |                                     |<----------------------|
   |                          |                                     | 10. Validates cents & |
   |                          |                                     |     status == SUCCESS |
   |                          |                                     | 11. Marks Order PAID  |
   |                          |<------------------------------------|                       |
   | 12. Displays verified    |                                                             |
   |     receipt & order link |                                                             |
   |<-------------------------|                                                             |
```

### B. Asynchronous Webhook Flow

```
Chapa Gateway                                Django Backend (/api/payments/chapa/webhook/)
      |                                                            |
      | 1. POST webhook event with X-Chapa-Signature               |
      |----------------------------------------------------------->|
      |                                                            | 2. Computes HMAC-SHA256 over raw body
      |                                                            |    using CHAPA_WEBHOOK_SECRET
      |                                                            | 3. If invalid -> returns 401 Unauthorized
      |                                                            | 4. Checks raw_body_hash for idempotency
      |                                                            | 5. GET /v2/payments/{ref}/verify to verify
      |                                                            |    amount, currency, and SUCCESS status
      |                                                            | 6. SELECT FOR UPDATE on Payment & Order
      |                                                            | 7. If paid: executes record_verified_payment_result
      |                                                            | 8. Out-of-order check: Never downgrades PAID orders
      |                                                            |
      | 9. HTTP 200 OK                                             |
      |<-----------------------------------------------------------|
```

---

## 4. Environment Variables & Configuration

Configure these in `.env` (refer to `.env.example`):

```env
# Chapa API v2 Credentials
CHAPA_SECRET_KEY=CHASECK_TEST-xxxxxxxxxxxxxxxxxxxx
CHAPA_PUBLIC_KEY=CHAPUBK_TEST-xxxxxxxxxxxxxxxxxxxx
CHAPA_ENCRYPTION_KEY=
CHAPA_WEBHOOK_SECRET=your_webhook_signing_secret_or_secret_key

# Gateway Base URL and Environment
CHAPA_BASE_URL=https://api.chapa.global
CHAPA_ENVIRONMENT=test

# Return and Webhook URLs
CHAPA_RETURN_URL=http://localhost:3000/payment/return
CHAPA_WEBHOOK_URL=https://your-domain.com/api/payments/chapa/webhook/
```

### Security Rules
- **Private keys**: `CHAPA_SECRET_KEY` and `CHAPA_WEBHOOK_SECRET` are never exposed to frontend code or API responses.
- **Amounts**: Never passed from frontend during verification; backend verifies against stored DB `amount_in_cents`.
- **References**: Generated as cryptographically safe timestamps + random hex (`YP261102A1B2C3D4`), length $\le 20$.

---

## 5. Local Testing & Webhook Tunneling

Since Chapa webhooks require a publicly accessible URL, you can tunnel your local Django server during development using either **ngrok** or **Cloudflare Tunnel**.

### Option A: Using ngrok

1. Start your local Django backend:
   ```bash
   docker compose up -d web
   ```
2. Start ngrok on port 8000:
   ```bash
   ngrok http 8000
   ```
3. Copy the HTTPS forwarding URL (e.g., `https://abc1234.ngrok-free.app`).
4. Set the webhook URL in your `.env` or in the Chapa Dashboard:
   ```env
   CHAPA_WEBHOOK_URL=https://abc1234.ngrok-free.app/api/payments/chapa/webhook/
   ```
5. Configure the Webhook Secret in the Chapa Dashboard under **Settings $\rightarrow$ Webhooks** and place that value into `CHAPA_WEBHOOK_SECRET` in `.env`.

### Option B: Using Cloudflare Tunnel

```bash
cloudflared tunnel --url http://localhost:8000
```
Use the assigned `*.trycloudflare.com` URL as your webhook destination.

---

## 6. Automated Testing

The integration includes a test suite covering unit, integration, and webhook security test cases.

### Running Backend Tests
```bash
docker exec ecommerce_project-web-1 python manage.py test project_apps.payments
```

Test coverage:
- **`ChapaServiceUnitTests`**:
  - `test_configuration_validation`: verifies missing credentials raise `PaymentConfigurationError`.
  - `test_decimal_to_cents_conversion`: verifies `100.00` becomes `10000`, prevents 0 or negative amounts.
  - `test_cents_to_decimal_conversion`: converts `10000` to `Decimal('100.00')`.
  - `test_merchant_reference_generation`: validates max 20 chars, alphanumeric prefix.
  - `test_initialize_hosted_payment_success`: validates payload sent to `/v2/payments/hosted`.
  - `test_verify_payment_success`: validates GET call to `/v2/payments/{ref}/verify`.
  - `test_webhook_signature_validation`: verifies valid and tampered HMAC-SHA256 signatures.

- **`PaymentApiIntegrationTests`**:
  - `test_initialize_payment_creates_record`: initializes payment for active order.
  - `test_initialize_payment_permission_denied`: prevents unauthorized users from paying for another user's order.
  - `test_verify_payment_endpoint_marks_order_paid`: verifies payment and transitions order to `paid` / `confirmed`.
  - `test_reference_lookup_auto_verifies_payment`: verifies return page endpoint auto-syncs status.
  - `test_verification_amount_mismatch_raises_error`: rejects payments where Chapa reported amount differs from DB.
  - `test_verification_currency_mismatch_raises_error`: rejects currency tampering.

- **`ChapaWebhookTests`**:
  - `test_webhook_missing_signature_rejected`: returns 401 Unauthorized.
  - `test_webhook_invalid_signature_rejected`: returns 401 Unauthorized on forged signatures.
  - `test_webhook_unknown_reference_returns_200_safely`: prevents webhook delivery failures on orphaned references.
  - `test_webhook_duplicate_raw_body_is_idempotent`: prevents replay attacks.
  - `test_webhook_success_marks_order_paid`: executes idempotent order fulfillment.
  - `test_out_of_order_webhook_does_not_downgrade_paid_order`: guarantees delayed failed events do not cancel confirmed paid orders.

### Running Frontend Tests
```bash
npm --prefix frontend test -- --run
```
Covers:
- `CheckoutPage`: Payment method selection, Chapa badge display, order creation with online redirect.
- `PaymentReturnPage`: Reference extraction from query params, success receipts, pending poll states, failed/retry flows.

---

## 7. Transition Checklist: Test to Live Mode

Before going live in production:

- [ ] **Chapa Dashboard Verification**:
  - Verify your Chapa merchant business account is approved and activated.
  - Navigate to **API Keys & Webhooks** in the Live Dashboard.
- [ ] **Production Environment Variables**:
  - Set `CHAPA_ENVIRONMENT=live`.
  - Replace test keys with Live API Keys:
    - `CHAPA_SECRET_KEY=CHASECK-xxxxxxxxxxxxxxxxxxxx`
    - `CHAPA_PUBLIC_KEY=CHAPUBK-xxxxxxxxxxxxxxxxxxxx`
    - `CHAPA_WEBHOOK_SECRET=your_live_webhook_secret`
- [ ] **Configured Webhook URL**:
  - Register `https://yourdomain.com/api/payments/chapa/webhook/` in the Chapa Live Dashboard.
  - Confirm HTTPS certificate is active (TLS 1.2+).
- [ ] **Database & Migrations**:
  - Ensure migration `payments.0001_initial` is applied in production Postgres.
- [ ] **Idempotency & Concurrency**:
  - Verify PostgreSQL handles atomic `SELECT FOR UPDATE` transactions with the appropriate pool settings.
- [ ] **End-to-End Live Canary Test**:
  - Execute a 1 ETB transaction using a real Telebirr / CBE Birr account to confirm end-to-end capture, return redirect, and fulfillment before full release.
