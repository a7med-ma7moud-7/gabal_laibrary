# Gabal Library Management System — Production Deployment Guide

## 1. Production Architecture
Gabal Library uses a **unified Vercel monorepo deployment** backed by an external managed PostgreSQL database (Neon or Supabase):
- **Frontend (SPA)**: React + Vite compiled into `frontend/dist` and served via Vercel's global CDN.
- **Backend (Serverless API)**: Express 5 application exported from [api/index.js](file:///c:/Users/qc/OneDrive/Desktop/gabal%20library/api/index.js) (stateless — no `app.listen()`, no local filesystem storage, no process-memory sessions).
- **Routing ([vercel.json](file:///c:/Users/qc/OneDrive/Desktop/gabal%20library/vercel.json))**:
  - `/api/(.*)` → `/api/index.js`
  - `/((?!api/).*)` → `/index.html` (React Router SPA fallback; never intercepts `/api/*`)
- **Same-Origin Cookies**: Because Frontend and `/api/*` share the same origin (`VITE_API_BASE_URL=/api`), HTTP-only `Secure` refresh cookies work across all browsers without cross-site cookie blocking.

---

## 2. Vercel Frontend & Backend Setup (Unified Monorepo Project)
1. Push this repository to a private GitHub repository (`main` branch).
2. In Vercel Dashboard → **Add New Project** → Import the GitHub repository.
3. Keep Root Directory at repository root `.` (configured automatically by `vercel.json`):
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build:vercel` (`prisma generate` + `vite build`)
   - **Output Directory**: `frontend/dist`
4. Configure Environment Variables (Section 5) separately for **Preview** (using a separate preview DB) and **Production** (using the dedicated production DB).

---

## 3. PostgreSQL Provider Setup (Neon or Supabase)
1. Create a **dedicated Production PostgreSQL project** (never share with dev/preview/test).
2. Obtain two connection strings:
   - **Pooled Connection (`DATABASE_URL`)**: Use the provider's connection pooler (PgBouncer / Neon `-pooler` endpoint with `?sslmode=require`) for Vercel Serverless runtime.
   - **Direct Connection (`DIRECT_URL`)**: Use the non-pooled direct endpoint (`?sslmode=require`) for Prisma CLI migrations (`prisma migrate deploy`).
3. Verify the provider's automated backup / point-in-time recovery (PITR) policy before launch.

---

## 4. Environment Variables Reference
Configure in Vercel → **Project Settings → Environment Variables** (never commit `.env` to Git):

| Variable | Scope | Required | Notes |
|---|---|---|---|
| `NODE_ENV` | Backend Runtime | Yes | `production` |
| `DATABASE_URL` | Backend Runtime | Yes | Pooled PostgreSQL URL (`sslmode=require`) |
| `DIRECT_URL` | Migrations / Prisma | Yes | Direct non-pooled PostgreSQL URL |
| `JWT_ACCESS_SECRET` | Backend Security | Yes | Unique 64-byte random hex secret |
| `JWT_ACCESS_EXPIRES_IN` | Backend Security | No | Default `15m` |
| `REFRESH_TOKEN_SECRET` | Backend Security | Yes | Unique 64-byte random hex secret (distinct from access secret) |
| `REFRESH_TOKEN_EXPIRES_IN` | Backend Security | No | Default `7d` |
| `FRONTEND_URL` | Backend CORS | Yes | Exact production origin, e.g. `https://gabal-library.vercel.app` |
| `CORS_ALLOWED_ORIGINS` | Backend CORS | No | Optional comma-separated additional origins |
| `COOKIE_DOMAIN` | Backend Auth | No | Leave empty for same-origin Vercel deployment |
| `BUSINESS_TIMEZONE` | Backend Reporting | Yes | IANA timezone, e.g. `Africa/Cairo` |
| `VITE_API_BASE_URL` | Frontend Build (Public) | Yes | `/api` (never put secrets in `VITE_*` variables) |
| `INITIAL_ADMIN_NAME` | Bootstrap Script Only | One-time | Remove after `npm run setup:admin` |
| `INITIAL_ADMIN_USERNAME` | Bootstrap Script Only | One-time | Remove after `npm run setup:admin` |
| `INITIAL_ADMIN_PASSWORD` | Bootstrap Script Only | One-time | Strong password; remove after `npm run setup:admin` |

Generate strong secrets locally with:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## 5. Prisma Migration Procedure
Run from a secure operator workstation (or CI release job) pointing to the target database:
```bash
# 1. Verify schema syntax
npm run prisma:validate

# 2. Apply all incremental migrations safely (NEVER use migrate reset or db push in production!)
npm run prisma:migrate:deploy

# 3. Seed system roles, permissions, 11 default expense categories & default system settings (idempotent)
npm run prisma:seed
```
**Existing Non-Destructive Migrations**:
1. `20261207120000_add_auth_users_roles_permissions`
2. `20261207130000_add_categories_products_inventory`
3. `20261207140000_add_suppliers_purchases_and_average_cost`
4. `20261207150000_add_sales_pos_models`
5. `20261207160000_add_expenses_and_expense_categories`
6. `20261207180000_add_system_settings_and_audit_description`

---

## 6. Initial Administrator Setup
No public registration exists and no hardcoded admin password is in source code.
1. Set `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_USERNAME`, and a strong `INITIAL_ADMIN_PASSWORD` in your local operator shell (never commit them).
2. Run:
   ```bash
   npm run setup:admin
   ```
3. Log in at `https://<your-domain>/login`, verify `ADMIN` role access, and unset/remove the bootstrap variables immediately.
4. Do **not** insert demo/test sales, purchases, or expenses into production.

---

## 7. Custom Domain & HTTPS Configuration
1. In Vercel → **Project Settings → Domains** → Add your custom domain (e.g., `library.example.com`).
2. Add the DNS record provided by Vercel (`CNAME` or `A` record) at your DNS registrar.
3. Wait for Vercel automatic Let's Encrypt SSL certificate issuance and verify HTTP → HTTPS automatic redirection.
4. Update `FRONTEND_URL` (or `CORS_ALLOWED_ORIGINS`) in Vercel Production env vars to include `https://library.example.com`, then redeploy.

---

## 8. Production Smoke Testing (Read-Only / Safe)
After deployment, verify without creating fake financial transactions:
1. `GET https://<domain>/api/health` returns `200` with `{ api: "healthy", database: "connected", environment: "production" }`.
2. Direct browser refresh on `/login`, `/`, `/products`, `/stock`, `/purchases`, `/pos`, `/sales`, `/expenses`, `/reports/financial`, `/settings`, `/admin/audit-logs` loads cleanly without 404.
3. Log in as the initial Admin, refresh the page (verifies HTTP-only refresh cookie + CSRF header), verify Dashboard, Settings, and Audit Logs load, toggle Arabic RTL ↔ English LTR, and log out.

---

## 9. Monitoring & Logs
- **Vercel Logs**: Vercel Dashboard → Project → **Logs** (Runtime Logs for `/api/index.js` serverless invocations, status codes, execution duration, and error alerts).
- **Database Monitoring**: Use Neon/Supabase dashboard for active connection count, query latency, and storage usage.
- **Security**: Application logs and Audit Logs never output passwords, JWTs, refresh tokens, or database credentials.

---

## 10. Backup & Recovery
- Enable automated daily snapshots and Point-in-Time Recovery (PITR) on Neon/Supabase before go-live.
- Manual logical backup before any future schema migration:
  ```bash
  pg_dump "$DIRECT_URL" --format=custom --file="gabal-backup-$(date +%Y%m%d-%H%M).dump"
  ```
- Never restore over production automatically without explicit approval (restoring an old snapshot discards subsequent legitimate sales/inventory movements).

---

## 11. Rollback Procedure
- **Application Rollback (Instant)**: In Vercel Dashboard → **Deployments** → select the last known good deployment → **Promote to Production**.
- **Database Rollback**: Do not run `prisma migrate reset`. Prefer forward-fix migrations (`prisma migrate deploy`) or, for catastrophic corruption, restore to a verified isolated database first and obtain explicit approval before cutover.

---

## 12. Common Deployment Errors & Remedies
- **403 `CORS_NOT_ALLOWED`**: Verify `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` matches the exact `https://` origin without trailing slash.
- **401 on `/api/auth/refresh` after login**: Confirm HTTPS is active (production cookies require `Secure: true`) and frontend calls `/api` on the same origin.
- **Prisma `P1001` / connection exhaustion**: Verify `DATABASE_URL` uses the pooled connection string (`?sslmode=require`) and `DIRECT_URL` uses the direct endpoint.
- **404 on SPA refresh**: Confirm `vercel.json` rewrites `/((?!api/).*)` to `/index.html`.
