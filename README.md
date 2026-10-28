# ShopHub E-Commerce Platform

A production-grade, full-stack e-commerce application featuring a **Django 5 + Django REST Framework** backend in Docker and a modern **React 18 + Strict TypeScript + Redux Toolkit (RTK Query) + Tailwind CSS** frontend.

---

## Architecture Overview

```
                      ┌───────────────────────────────────────┐
                      │          React 18 Frontend            │
                      │  (Vite, TypeScript, Redux, RTK Query) │
                      │       http://localhost:3000           │
                      └──────────────────┬────────────────────┘
                                         │
                    Vite Proxy (/api)    │  HttpOnly Cookies
                                         ▼
                      ┌───────────────────────────────────────┐
                      │       Django REST API (Docker)        │
                      │         http://localhost:8000         │
                      └──────────┬─────────────────┬──────────┘
                                 │                 │
                                 ▼                 ▼
                      ┌──────────────────┐  ┌─────────────────┐
                      │    PostgreSQL    │  │   Cloudinary    │
                      │  Container: 5432 │  │  Product Media  │
                      └──────────────────┘  └─────────────────┘
```

### Core Design Principles

1. **Server-Authoritative State**: No client-side price or stock calculation is ever trusted. Cart totals, variant pricing, discount schedules, and order totals are computed strictly on the backend.
2. **Secure HttpOnly Cookie Authentication**: Access and refresh tokens are stored exclusively in HttpOnly cookies with `SameSite="Lax"`, protecting credentials from XSS and client-side extraction.
3. **Idempotent Checkout**: Every checkout transaction submits a unique client-generated UUID `Idempotency-Key`, guarding against accidental duplicate order submissions, network timeouts, and double deductions.
4. **Resilient Social Login**: Google OAuth2 authentication flow works both with live Google Cloud OAuth credentials and localized development simulation.

---

## Tech Stack

### Frontend (`/frontend`)
- **Framework**: React 18 with Vite
- **Language**: TypeScript (Strict mode enabled)
- **State Management**: Redux Toolkit & centralized RTK Query
- **Routing**: React Router DOM v6 with protected and guest-only guards
- **Styling**: Tailwind CSS & Lucide React icons
- **Testing**: Vitest & React Testing Library (22 test suites, 68 automated tests)
- **Code Quality**: ESLint with TypeScript rules

### Backend (`/backend`)
- **Framework**: Django 5.0 + Django REST Framework
- **Database**: PostgreSQL (Docker container on port 5433 host / 5432 internal)
- **Auth**: SimpleJWT with custom `CookieJWTAuthentication` & `django-allauth`
- **Media**: Cloudinary Storage
- **Documentation**: drf-spectacular (OpenAPI / Swagger at `/api/docs/`)

---

## API Integration Map

| App | Method | Endpoint | Purpose |
| :--- | :--- | :--- | :--- |
| **Accounts** | `POST` | `/api/accounts/register/` | Register new customer account |
| **Accounts** | `POST` | `/api/accounts/login/` | Customer login; issues HttpOnly JWT cookies |
| **Accounts** | `POST` | `/api/accounts/logout/` | Invalidates session and clears cookies |
| **Accounts** | `GET` | `/api/accounts/current_user/` | Hydrates current authenticated user session |
| **Accounts** | `POST` | `/api/accounts/refresh_token/` | Refreshes access token via refresh cookie |
| **Accounts** | `POST` | `/api/accounts/google-login/` | Google OAuth registration & login |
| **Accounts** | `POST` | `/api/accounts/oauth-success/` | Issues JWT cookies for OAuth authenticated user |
| **Accounts** | `GET` | `/api/accounts/oauth-current-user/` | Retrieves authenticated OAuth user profile |
| **Catalog** | `GET` | `/api/products/categories/` | Lists category taxonomy |
| **Catalog** | `GET` | `/api/products/products/` | Lists products with search, category, ordering, and filters |
| **Catalog** | `GET` | `/api/products/products/<slug>/` | Retrieves product detail, variants, attributes, reviews |
| **Catalog** | `GET` | `/api/products/products/<slug>/reviews/` | Lists reviews for product |
| **Cart** | `GET` | `/api/cart/` | Retrieves user's active shopping cart |
| **Cart** | `POST` | `/api/cart/add_item/` | Adds variant with quantity to cart |
| **Cart** | `POST` | `/api/cart/update_item/` | Updates quantity of a cart line item |
| **Cart** | `POST` | `/api/cart/remove_item/` | Removes line item from cart |
| **Checkout** | `POST` | `/api/checkout/` | Idempotent order placement from active cart |
| **Orders** | `GET` | `/api/orders/` | Lists authenticated customer order history |
| **Orders** | `GET` | `/api/orders/<uuid:pk>/` | Retrieves order detail snapshot and shipping address |
| **Orders** | `POST` | `/api/orders/<uuid:pk>/cancel/` | Cancels eligible order and restores inventory |

---

## Quick Start & Running Guide

### 1. Prerequisites
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose
- [Node.js](https://nodejs.org/) (v18 or higher) and npm

### 2. Backend Setup (Docker)
From the repository root:

```bash
# Start backend containers (PostgreSQL + Django)
docker compose up -d

# Verify containers are running
docker compose ps

# (Optional) Run backend tests
docker compose exec web python manage.py test
```

The Django REST API runs on `http://localhost:8000`. Swagger documentation is available at `http://localhost:8000/api/docs/`.

### 3. Frontend Setup
From the repository root:

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

The frontend application runs on `http://localhost:3000`.
Requests to `/api/*` are automatically proxied to `http://127.0.0.1:8000`.

---

## Available Scripts

In the `frontend` directory:

| Script | Command | Purpose |
| :--- | :--- | :--- |
| **Dev Server** | `npm run dev` | Launches Vite development server on port 3000 |
| **Test Suite** | `npm run test` | Executes full Vitest unit & integration test suite |
| **Typecheck** | `npm run typecheck` | Runs `tsc --noEmit` across entire TypeScript codebase |
| **Lint** | `npm run lint` | Runs ESLint with zero-warning threshold |
| **Production Build**| `npm run build` | Compiles optimized production bundle in `dist/` |

---

## Frontend Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── auth/          # ProtectedRoute, GuestOnlyRoute, GoogleLoginButton
│   │   ├── cart/          # CartItemRow, CartSummary
│   │   ├── catalog/       # ProductCard, ProductGrid, ProductVariantSelector, Filters
│   │   ├── checkout/      # ShippingAddressForm, CheckoutReview
│   │   ├── layout/        # AppLayout, Navbar, Footer
│   │   ├── orders/        # OrderStatusBadge, OrderTimeline
│   │   └── ui/            # Button, Input, Alert, Card, Badge, LoadingSpinner
│   ├── hooks/             # useAuthBootstrap
│   ├── pages/             # HomePage, ProductList, ProductDetail, Cart, Checkout,
│   │                      # OrderConfirmation, OrderHistory, OrderDetail, Account,
│   │                      # LoginPage, RegisterPage, OAuthCallbackPage, NotFoundPage
│   ├── router/            # Centralized React Router configuration
│   ├── services/          # RTK Query baseApi, authApi, catalogApi, cartApi, ordersApi
│   ├── store/             # Redux Toolkit store, authSlice, hooks
│   ├── types/             # TypeScript definitions (auth, catalog, cart, orders)
│   ├── App.tsx            # Application entry with Redux & Router providers
│   └── main.tsx           # React root mount
└── vite.config.ts         # Vite configuration with proxy and path aliases
```

---

## License

This project is licensed under the MIT License.
