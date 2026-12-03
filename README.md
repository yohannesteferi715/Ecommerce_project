# YoShop E-Commerce Platform

A full-stack Ethiopian e-commerce marketplace featuring a **Django 5.0 + Django REST Framework** backend running in Docker, **Neon PostgreSQL (`pgvector`)** cloud database, **Cloudinary** media storage, **Chapa API v2** online payments in Ethiopian Birr (**ETB**), a **LangChain + Google Gemini** AI Shopping & Support Assistant, and a responsive **React 18 + TypeScript + Redux Toolkit (RTK Query) + Tailwind CSS** frontend.

---

## Architecture Overview

```
                   ┌──────────────────────────────────────────┐
                   │             React 18 Frontend            │
                   │  (Vite, TypeScript, Redux, RTK Query)    │
                   │          http://localhost:3000           │
                   └─────────────────────┬────────────────────┘
                                         │
                  Vite Proxy (/api)      │  HttpOnly JWT Cookies
                                         ▼
                   ┌──────────────────────────────────────────┐
                   │         Django 5 REST API (Docker)       │
                   │          http://localhost:8000           │
                   └──┬───────────┬──────────────┬─────────┬──┘
                      │           │              │         │
                      ▼           ▼              ▼         ▼
             ┌──────────────┐ ┌──────────┐ ┌─────────┐ ┌─────────────┐
             │ Neon Postgres│ │Cloudinary│ │  Chapa  │ │Google Gemini│
             │  + pgvector  │ │  Media   │ │  API v2 │ │  + LangChain│
             └──────────────┘ └──────────┘ └─────────┘ └─────────────┘
```

### Core Engineering Principles
1. **Server-Authoritative Pricing & Inventory**: Cart subtotals, active promotional deal discounts, shipping fees, taxes, and stock reservations are computed and validated strictly inside backend database transactions.
2. **Unified ETB Currency**: Prices, discounts, cart summaries, checkout totals, PDF tax invoices, admin reports, and AI assistant responses operate consistently in Ethiopian Birr (`ETB`).
3. **HttpOnly Cookie JWT Authentication**: Access and refresh tokens are stored in HttpOnly cookies via `CookieJWTAuthentication`, paired with `django-allauth` and Google OAuth2 support.
4. **Idempotent Checkout & Payment Verification**: Checkout requires a client UUID `idempotency_key`, with Chapa transaction verification and webhook validation (`docs/CHAPA_INTEGRATION.md`).
5. **Responsive Mobile-to-Desktop UI**: Every storefront view, customer dashboard page, AI assistant panel, and admin management table/card adapts across mobile (`320px+`), tablet (`768px+`), and desktop (`1024px+`) breakpoints with Light/Dark mode support.

---

## Key Features

### Customer Storefront (`/`)
- **Home & Discovery**: Dynamic hero slider banners, featured categories, flash deal countdown sections, bestseller/top-rated catalog tabs, and responsive navigation drawer.
- **Catalog & Product Details**: Live category filtering, price range (`ETB`), sale/in-stock filters synchronized with URL parameters, multi-attribute variant selector, image gallery, and verified-purchase customer reviews with rating distribution bars.
- **Cart, Checkout & Orders**: Persistent server-backed cart, shipping address validation, Chapa Gateway (`Telebirr`, `CBE Birr`, `Awash Birr`, Cards) & Cash on Delivery checkout, order confirmation, live fulfillment timeline, reorder, archive/restore, cancellation, return requests, and downloadable **ReportLab PDF invoices**.

### AI Shopping & Support Assistant (`/assistant` & Floating Widget)
- **Unified LangChain + Gemini Agent**: Answers store policy/FAQ questions using **RAG (`pgvector`)**, searches the live product catalog (`product_search`), and checks authenticated customers' orders and shipment tracking (`order_tools`).
- **Guardrails & Support Handoff**: Strictly scoped to shopping/order support without exposing internal chunk IDs, with structured support handoff contact cards (`SUPPORT_CONTACT_PHONES`, `SUPPORT_CONTACT_EMAILS`).
- **Conversation History**: Persistent chat sessions with formal topic naming, resizable desktop history drawer, and fast single/bulk history deletion.

### Admin Portal (`/admin`)
- **Dashboard Analytics**: Revenue metrics (`ETB`), order status breakdown, and recent activity.
- **Catalog, Inventory & Promotions**: Create/edit products, variants, categories, featured promotional deal campaigns, and hero slider banners.
- **Orders, Reviews & Users**: Order detail & status transitions, customer review moderation (`approve` / `reject` / `flag`), and customer/staff role management.
- **Store Branding & AI Knowledge Base**: Dynamic store logo/favicon uploads and admin knowledge base document upload (`.txt`, `.md`, `.pdf`, `.docx`) with vector chunking and active/inactive toggles.

---

## Tech Stack

### Frontend (`/frontend`)
- **Framework**: React `^18.3.1`, Vite `^5.4.9`, TypeScript `~5.6.3`
- **State & Routing**: Redux Toolkit `^2.3.0` + RTK Query, React Router DOM `^6.27.0`
- **Styling & Icons**: Tailwind CSS `^3.4.14`, Lucide React `^0.454.0`
- **Testing & Tooling**: Vitest `^2.1.3`, React Testing Library `^16.0.1`, ESLint `^8.57.1`

### Backend (`/backend`)
- **Framework**: Django `5.0.2`, Django REST Framework `3.15.1`, SimpleJWT `5.3.0`
- **Auth & Docs**: `django-allauth`, `dj-rest-auth`, `drf-spectacular` (OpenAPI/Swagger & ReDoc)
- **Database**: Remote **Neon PostgreSQL** with `psycopg2-binary` & `pgvector` (no local database container required)
- **AI & Documents**: `langchain`, `langchain-community`, `langchain-text-splitters`, `langchain-google-genai`, `pypdf`
- **Media & Invoices**: `cloudinary`, `django-cloudinary-storage`, `reportlab`, `pillow`

---

## API Overview

Interactive API documentation is served automatically at:
- **Swagger UI**: `http://localhost:8000/api/docs/`
- **ReDoc**: `http://localhost:8000/api/redoc/`
- **OpenAPI Schema**: `http://localhost:8000/api/schema/`

| Module | Base Prefix | Highlights |
| :--- | :--- | :--- |
| **Accounts & Auth** | `/api/accounts/` | `register/`, `login/`, `logout/`, `refresh_token/`, `current_user/`, `google-login/`, `admin/users/` |
| **Products & Reviews** | `/api/products/` | `products/`, `categories/`, `tags/`, `attributes/`, `branding/`, `hero-banners/`, `reviews/`, `admin/reviews/` |
| **Shopping Cart** | `/api/cart/` | `GET /api/cart/`, `items/`, `items/<id>/`, `clear/` |
| **Checkout & Orders** | `/api/checkout/`, `/api/orders/` | `POST /api/checkout/`, `summary/`, `<uuid>/`, `cancel/`, `archive/`, `restore/`, `invoice/`, `reorder/`, `return/`, `transition/` |
| **Payments (Chapa)** | `/api/payments/` | `initialize/`, `<uuid>/verify/`, `<uuid>/status/`, `by-reference/<ref>/`, `chapa/webhook/` |
| **Promotional Deals** | `/api/deals/`, `/api/admin/deals/` | Active/upcoming/featured deals + admin campaign & deal-item management |
| **AI Assistant & KB** | `/api/ai/`, `/api/ai-search/` | `chat/`, `health/`, `conversations/`, `faq/chat/`, `orders/chat/`, `admin/documents/` |

---

## Prerequisites & Quick Start

### 1. Prerequisites
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose (`docker compose`)
- [Node.js](https://nodejs.org/) (v18+) & `npm`
- A **Neon PostgreSQL** connection string (`DATABASE_URL` with `sslmode=require`), **Cloudinary** keys, **Chapa** keys, and a **Google Gemini** API key (`GEMINI_API_KEY`).

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root (and `backend/.env` if running Django outside Docker) and fill in your credentials:

```bash
cp .env.example .env
```

Key environment variables defined in `.env.example`:
- **Database**: `DATABASE_URL`, `DB_CONN_MAX_AGE`
- **Django**: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`
- **Cloudinary**: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Chapa Payments**: `CHAPA_SECRET_KEY`, `CHAPA_PUBLIC_KEY`, `CHAPA_ENCRYPTION_KEY`, `CHAPA_WEBHOOK_SECRET`, `CHAPA_BASE_URL`, `CHAPA_ENVIRONMENT`, `CHAPA_WEBHOOK_URL`, `CHAPA_RETURN_URL`
- **Google OAuth**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_CALLBACK_URL`
- **Gemini & AI RAG**: `GEMINI_API_KEY`, `GEMINI_LLM_MODEL`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_EMBEDDING_DIMENSION`, `AI_CHUNK_SIZE`, `AI_CHUNK_OVERLAP`, `AI_MAX_UPLOAD_SIZE_MB`, `AI_RETRIEVAL_LIMIT`, `AI_SIMILARITY_THRESHOLD`, `AI_HISTORY_LIMIT`, `AI_MAX_TOOL_ROUNDS`, `AI_REQUEST_TIMEOUT`, `AI_CHAT_RATE_LIMIT`, `AI_SEARCH_RATE_LIMIT`
- **Support Handoff**: `SUPPORT_CONTACT_PHONES`, `SUPPORT_CONTACT_EMAILS`

### 3. Start the Backend (Docker)
From the repository root (`compose.yaml` runs the `web` Django service against your configured `DATABASE_URL`):

```bash
# Build and start backend API container on port 8000
docker compose up -d --build

# Run database migrations on Neon PostgreSQL (first setup or after pulling migrations)
docker compose exec web python manage.py migrate

# (Optional) Seed sample catalog products & categories (see backend/README.seed.md)
docker compose exec web python manage.py seed_catalog --skip-images
```

### 4. Start the Frontend (Vite)
From the `frontend/` directory:

```bash
cd frontend
npm install
npm run dev
```

- Storefront & AI Assistant: `http://localhost:3000/` (proxies `/api/*` to `http://127.0.0.1:8000`)
- Admin Portal: `http://localhost:3000/admin/login`
- Backend API & Docs: `http://localhost:8000/api/docs/`

---

## Testing & Quality Checks

### Frontend (`frontend/`)
```bash
npm run build       # TypeScript compilation (tsc -b) + Vite production build
npm run test        # Vitest unit & component test suite (38 files, 131 tests)
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint check
```

### Backend (`backend/` via Docker)
```bash
docker compose exec web python manage.py check
docker compose exec web python manage.py test
```

---

## Project Structure

```
Ecommerce_project/
├── compose.yaml                  # Docker service definition for Django backend (web)
├── .env.example                  # Environment variable template (Neon DB, Chapa, Gemini, OAuth)
├── docs/
│   └── CHAPA_INTEGRATION.md      # Detailed Chapa API v2 & webhook guide
├── backend/
│   ├── Dockerfile
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/                   # Django settings, root urls, ASGI/WSGI
│   └── project_apps/
│       ├── accounts/             # Users, HttpOnly JWT auth, Google OAuth, admin staff APIs
│       ├── ai_assistant/         # LangChain + Gemini agents, pgvector RAG, KB upload, history
│       ├── cart/                 # Persistent server-authoritative cart
│       ├── deals/                # Flash deals, campaign pricing & admin deal endpoints
│       ├── orders/               # Idempotent checkout, tracking, returns & ETB PDF invoices
│       ├── payments/             # Chapa payment initialization, verification & webhooks
│       └── products/             # Categories, products, variants, reviews, banners & branding
└── frontend/
    ├── package.json
    ├── vite.config.ts            # Port 3000 dev server & /api proxy
    └── src/
        ├── components/           # admin/, ai/, auth/, cart/, catalog/, checkout/, home/, layout/, orders/, ui/
        ├── context/              # ThemeContext (dark/light mode)
        ├── hooks/                # useAuthBootstrap
        ├── pages/                # Customer pages & pages/admin/* (14 admin routes)
        ├── router/               # React Router v6 routes & auth/admin guards
        ├── services/             # RTK Query API slices (baseApi, aiApi, adminApi, etc.)
        ├── store/                # Redux store & authSlice
        ├── types/                # TypeScript models
        └── utils/                # Shared ETB currency formatting utilities
```

---

## License

This project is licensed under the MIT License.
