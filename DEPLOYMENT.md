# Production Deployment Guide (Render + Vercel + Neon + Google OAuth)

This guide covers deploying the existing YoShop e-commerce application with:

- **Backend**: Django 5 + DRF + Gunicorn + WhiteNoise on **Render (Free Tier, Docker)**
- **Frontend**: React + TypeScript + Vite on **Vercel (Free / Hobby)**
- **Database**: **Neon PostgreSQL** (already provisioned)
- **Media / Email / Payments / AI**: Cloudinary, Resend HTTP API, Chapa, and Google Gemini

---

## Architecture Overview

- Vercel serves the compiled React SPA (`frontend/dist`) and routes all client-side URLs back to `/index.html` using `frontend/vercel.json`.
- Render runs `backend/Dockerfile` with `gunicorn config.wsgi:application` listening on `$PORT`, serving static admin/API docs assets via WhiteNoise.
- Authentication uses HttpOnly `access_token` and `refresh_token` cookies via `CookieJWTAuthentication`. When `DJANGO_DEBUG=False`, auth cookies automatically default to `Secure=True` and `SameSite=None` so cross-origin `fetch(..., { credentials: "include" })` works between `https://<app>.vercel.app` and `https://<service>.onrender.com`.

> [!NOTE]
> If strict browsers (e.g., Safari with "Prevent cross-site tracking") block third-party cookies across separate `vercel.app` and `onrender.com` root domains, attach subdomains of the same root domain later (for example `shop.yourdomain.com` on Vercel and `api.yourdomain.com` on Render).

---

## Part 1: Deploy Backend on Render (Free Tier, Docker)

### 1. Create the Web Service

1. Push your repository to GitHub (verify `.env` files are **not** committed).
2. In the [Render Dashboard](https://dashboard.render.com/), click **New + -> Web Service**.
3. Connect your GitHub repository.
4. Configure the build settings:
   - **Name**: e.g., `yoshop-backend`
   - **Region**: Choose one close to your Neon region
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `Dockerfile` (relative to Root Directory `backend`)
   - **Instance Type**: `Free`
   - **Health Check Path**: `/api/health/`

> [!IMPORTANT]
> **Root Directory MUST be `backend`** so Docker builds with `backend/` as the build context (`COPY requirements.txt .` and `COPY . .` in `backend/Dockerfile`).

### 2. Configure Render Environment Variables

Add the following environment variables in **Render -> Environment**. Replace placeholder values with your real production values and **replace `<your-frontend>.vercel.app` and `<your-backend>.onrender.com` with your actual URLs** (you can update `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` right after Step 2 gives you the exact Vercel URL):

| Variable | Value / Example | Required |
| --- | --- | --- |
| `DJANGO_DEBUG` | `False` | Yes |
| `DJANGO_SECRET_KEY` | `<50+ random secret chars>` | Yes |
| `DATABASE_URL` | `postgresql://...?...sslmode=require` (Neon pooled URL) | Yes |
| `ALLOWED_HOSTS` | `<your-backend>.onrender.com` | Yes |
| `FRONTEND_URL` | `https://<your-frontend>.vercel.app` | Yes |
| `CORS_ALLOWED_ORIGINS` | `https://<your-frontend>.vercel.app` | Yes |
| `CSRF_TRUSTED_ORIGINS` | `https://<your-frontend>.vercel.app,https://<your-backend>.onrender.com` | Yes |
| `AUTH_COOKIE_SECURE` | `True` | Yes |
| `AUTH_COOKIE_SAMESITE` | `None` | Yes |
| `ALLOW_MOCK_SOCIAL_LOGIN` | `False` | Yes |
| `SECURE_SSL_REDIRECT` | `True` | Recommended |
| `SECURE_HSTS_SECONDS` | `31536000` | Recommended |
| `SECURE_HSTS_INCLUDE_SUBDOMAINS` | `True` | Recommended |
| `SECURE_HSTS_PRELOAD` | `True` | Recommended |
| `RUN_MIGRATIONS_ON_STARTUP` | `true` | Free Tier |
| `WEB_CONCURRENCY` | `1` | Recommended (512 MB RAM) |
| `GUNICORN_THREADS` | `4` | Recommended |
| `DB_CONN_MAX_AGE` | `60` | Recommended |
| `CLOUDINARY_CLOUD_NAME` | `<your-cloud-name>` | Yes |
| `CLOUDINARY_API_KEY` | `<your-api-key>` | Yes |
| `CLOUDINARY_API_SECRET` | `<your-api-secret>` | Yes |
| `RESEND_API_KEY` | `re_...` | Yes (password reset) |
| `DEFAULT_FROM_EMAIL` | `YoShop <no-reply@yourdomain.com>` or `YoShop <onboarding@resend.dev>` | Yes |
| `PASSWORD_RESET_TIMEOUT` | `1800` | Optional (30 min) |
| `PASSWORD_RESET_RATE_LIMIT` | `20/min` | Optional |
| `GOOGLE_CLIENT_ID` | `<id>.apps.googleusercontent.com` | Yes (Google login) |
| `GOOGLE_CLIENT_SECRET` | `GOCSPX-...` | Yes (Google login) |
| `GOOGLE_OAUTH_CALLBACK_URL` | `https://<your-frontend>.vercel.app/oauth/callback` | Recommended |
| `CHAPA_SECRET_KEY` | `CHASECK_...` | Yes (Payments) |
| `CHAPA_PUBLIC_KEY` | `CHAPUBK_...` | Yes |
| `CHAPA_ENCRYPTION_KEY` | `<your-chapa-encryption-key>` | Yes |
| `CHAPA_WEBHOOK_SECRET` | `<your-chapa-webhook-secret>` | Yes |
| `CHAPA_ENVIRONMENT` | `test` or `live` | Yes |
| `CHAPA_BASE_URL` | `https://api.chapa.co` (standard Chapa keys) or `https://api.chapa.global` | Recommended |
| `CHAPA_RETURN_URL` | `https://<your-frontend>.vercel.app/payment/return` | Optional (auto-derived from `FRONTEND_URL`) |
| `CHAPA_WEBHOOK_URL` | `https://<your-backend>.onrender.com/api/payments/chapa/webhook/` | Recommended |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` | Yes (AI Assistant) |
| `SUPPORT_CONTACT_PHONES` | `+251 911 000 000,+251 116 000 000` | Optional |
| `SUPPORT_CONTACT_EMAILS` | `support@yoshop.et` | Optional |

### 3. Deploy & Apply Migrations Safely

- `backend/Dockerfile` runs `collectstatic --noinput` at Docker build time cleanly using WhiteNoise (`CompressedManifestStaticFilesStorage`).
- On container startup, `RUN_MIGRATIONS_ON_STARTUP=true` runs `python manage.py migrate --noinput` automatically before `exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000}`.
- If you later upgrade beyond a single Free instance, run migrations in a Render Pre-Deploy Command and set `RUN_MIGRATIONS_ON_STARTUP=false`.

### 4. Test the Deployed Backend API

```bash
curl -i https://<your-backend>.onrender.com/api/health/
curl -i https://<your-backend>.onrender.com/api/products/branding/
```

Expect `HTTP/2 200` and JSON responses (`{"status": "ok"}`). Note Render Free Tier instances spin down after ~15 minutes of inactivity, so the first request after sleep may take ~30-50 seconds.

---

## Part 2: Deploy Frontend on Vercel (Free / Hobby)

### 1. Import Project & Build Settings

1. In [Vercel Dashboard](https://vercel.com/new), click **Add New... -> Project** and import your GitHub repository.
2. Configure **Project Settings**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

### 2. Configure Vercel Environment Variables

Add ONLY public `VITE_*` variables under **Project Settings -> Environment Variables**:

| Variable | Value | Environments |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://<your-backend>.onrender.com/api` | Production, Preview |
| `VITE_GOOGLE_CLIENT_ID` | `<id>.apps.googleusercontent.com` | Production, Preview |

> [!CAUTION]
> Never add `DJANGO_SECRET_KEY`, `DATABASE_URL`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `CHAPA_SECRET_KEY`, or `GEMINI_API_KEY` to Vercel. Any variable prefixed with `VITE_` is embedded in public browser JavaScript.

### 3. Deploy & Verify SPA Routing

- Click **Deploy**.
- `frontend/vercel.json` configures a SPA rewrite (`/(.*) -> /index.html`), so refreshing deep routes (`/deals`, `/products/...`, `/oauth/callback`, `/reset-password`, `/admin`) works without Vercel returning `404`.
- After Vercel gives you your live URL (e.g., `https://yoshop.vercel.app`), update `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `GOOGLE_OAUTH_CALLBACK_URL`, and `CHAPA_RETURN_URL` on Render and trigger a redeploy if they used placeholder values.

---

## Part 3: Google OAuth Cloud Console Configuration

In [Google Cloud Console](https://console.cloud.google.com/apis/credentials):

1. Select your project -> **APIs & Services -> Credentials**.
2. Click your **OAuth 2.0 Client ID** (type: **Web application**).
3. Add these exact values (matching `frontend/src/components/auth/GoogleLoginButton.tsx` and `backend/project_apps/accounts/api/oauth_views.py`):

#### Authorized JavaScript Origins
- Production: `https://<your-frontend>.vercel.app`
- Local development: `http://localhost:3000`

#### Authorized Redirect URIs
- Production: `https://<your-frontend>.vercel.app/oauth/callback`
- Local development: `http://localhost:3000/oauth/callback`

> [!IMPORTANT]
> Do not add trailing slashes to Authorized JavaScript Origins, and verify `GOOGLE_CLIENT_ID` on Render matches `VITE_GOOGLE_CLIENT_ID` on Vercel, and `FRONTEND_URL` on Render matches `https://<your-frontend>.vercel.app` with no trailing slash.

---

## Part 4: Local Development Quick Reference

Local development remains unchanged:

- **Backend (Docker Compose)**: `docker compose up --build` runs `python manage.py runserver 0.0.0.0:8000` using `.env` with `DJANGO_DEBUG=True` (`compose.yaml` overrides `Dockerfile` `CMD`).
- **Frontend (Vite Dev Server)**: `npm --prefix frontend run dev` runs on `http://localhost:3000` and proxies `/api` to `http://127.0.0.1:8000`.
