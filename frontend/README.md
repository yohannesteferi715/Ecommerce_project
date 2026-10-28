# ShopHub Frontend

React 18 + Strict TypeScript + Redux Toolkit + RTK Query + Tailwind CSS frontend application for the ShopHub e-commerce platform.

---

## Features

- **Centralized RTK Query (`baseApi.ts`)**: Built with `credentials: 'include'` for automated HttpOnly cookie session management and cache invalidation tags (`['Auth', 'Product', 'Category', 'Cart', 'Order']`).
- **Authentication**:
  - Email/password registration and login with client validation.
  - Social registration & login (Google OAuth) with fallback development authentication.
  - Automatic session hydration via `useAuthBootstrap` querying `/api/accounts/current_user/` on initial app mount.
  - `ProtectedRoute` and `GuestOnlyRoute` navigation guards.
- **Product Catalog**:
  - Live filtering (category pills, search, min/max price, on sale, in stock) synchronized with URL search params.
  - Product card skeletons and responsive grid layout.
  - Detailed product page with interactive image gallery, attribute selector (Size, Color, etc.), real-time stock and pricing adjustments, and customer reviews.
- **Shopping Cart**:
  - Server-authoritative state management (no unverified client totals).
  - Live navbar unit counter with pulse animations.
  - Item row quantity increment/decrement, remove actions, and financial summary.
- **Checkout & Order Placement**:
  - Full shipping address form with field-level validation.
  - Idempotency key (UUID) per checkout attempt to prevent double submissions.
  - Order confirmation screen showing real created order snapshots.
- **Order Management & Customer Dashboard**:
  - Filterable order history (All, Active, Completed, Cancelled).
  - Order progression timeline (`OrderTimeline.tsx`).
  - Line items breakdown with original price snapshots.
  - In-app order cancellation for eligible orders (`pending`, `confirmed`) with backend stock restoration.
  - Customer account profile screen.

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start development server (runs on http://localhost:3000)
npm run dev

# 3. Run automated tests (Vitest)
npm run test

# 4. Run type checker
npm run typecheck

# 5. Run linter
npm run lint

# 6. Build production bundle
npm run build
```

---

## Environment Variables

Create a `.env` or `.env.local` file in the `frontend` directory if customization is required:

```env
# Optional: Override the base API URL (defaults to Vite proxy /api)
# VITE_API_BASE_URL=http://localhost:8000/api

# Optional: Google OAuth Client ID for live Google Cloud consent
# VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```
