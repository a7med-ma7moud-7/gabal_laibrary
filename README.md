# Gabal Library Management System

## 1. Project Overview

**Gabal Library** is a web-based Library Management System built for a single physical library branch to manage products, categories, inventory, suppliers, purchase invoices, cash Point of Sale (POS) transactions, operating expenses, and financial reporting.

The application is structured as a single-repository **monorepo** (React frontend + Node.js/Express backend + PostgreSQL/Prisma) designed for seamless deployment on **Vercel** with an external managed PostgreSQL database (such as **Neon** or **Supabase**).

> **Current Status — Phase 10 Complete (System Settings, Audit Logs & Administration)**  
> Completed modules:
> - **Phase 01**: Project Foundation & Monorepo Architecture
> - **Phase 02**: UI/UX Design System & Dashboard Layout (RTL Arabic & LTR English)
> - **Phase 03**: Authentication, JWT/Refresh Cookies, RBAC Permissions & User Management
> - **Phase 04**: Categories (2-Level Hierarchy) & Products Catalog with Opening Stock
> - **Phase 05**: Inventory Management, Atomic Stock Movements, Adjustments & Low-Stock Alerts
> - **Phase 06**: Suppliers & Purchase Invoices with Weighted Average Cost (`averageCost`)
> - **Phase 07**: Sales Management & Cash-Only Point of Sale (POS) with Historical COGS Snapshots
> - **Phase 08**: Operating Expenses, Expense Categories, Profit & Loss Financial Reports, Trends, Category Breakdown & CSV Exports
> - **Phase 09**: Data-Driven Dashboard & Business Analytics (KPIs with Previous-Period Comparison, Sales Trends, Top Products, Sales by Category, Inventory Alerts, Phase 08 Financial Overview, Expenses Breakdown & Recent Activity)
> - **Phase 10**: Centralized System Settings (General, Localization, Inventory, Sales & Receipt Preview with Fixed EGP Currency), Immutable Audit Logs Viewer & CSV Export, and User Activity Administration
- **Phase 11**: System Integration Testing, E2E Scenarios, Security & Performance QA ([TESTING.md](file:///c:/Users/qc/OneDrive/Desktop/gabal%20library/docs/TESTING.md))
- **Phase 12**: Production Deployment Configuration & Launch Guide ([DEPLOYMENT.md](file:///c:/Users/qc/OneDrive/Desktop/gabal%20library/docs/DEPLOYMENT.md))

---

## 2. Technology Stack

### Frontend
- **React** (JavaScript)
- **Vite**
- **Tailwind CSS** (`@tailwindcss/vite`)
- **React Router** (`react-router-dom`)
- **Axios**
- **Lucide React**

### Backend
- **Node.js** (ESM)
- **Express.js**
- **Zod** (environment & request validation)
- **CORS** (environment-based allowed origins)
- Centralized response formatting and error handling

### Database
- **PostgreSQL** (external managed provider, e.g., Neon or Supabase)
- **Prisma ORM**

### Deployment
- **GitHub** (single monorepo)
- **Vercel** (static Vite frontend + Vercel Serverless Function backend)

---

## 3. Repository Structure

```text
gabal-library/
├── api/
│   └── index.js                 # Vercel Serverless Function entry point
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   │   └── LanguageContext.jsx
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   └── HomePage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── styles/
│   │   │   └── index.css
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   └── health.controller.js
│   │   ├── middleware/
│   │   │   ├── errorHandler.js
│   │   │   ├── notFoundHandler.js
│   │   │   └── validateRequest.js
│   │   ├── routes/
│   │   │   ├── health.routes.js
│   │   │   └── index.js
│   │   ├── services/
│   │   │   └── health.service.js
│   │   ├── utils/
│   │   │   ├── apiResponse.js
│   │   │   └── AppError.js
│   │   ├── app.js               # Express app (used by both local server and Vercel)
│   │   └── server.js            # Local development server entry point only
│   └── package.json
├── package.json
├── vercel.json
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Prerequisites

- **Node.js** v20+ (tested on Node.js v24)
- **npm** v10+
- An external managed **PostgreSQL** database (e.g., [Neon](https://neon.tech) or [Supabase](https://supabase.com)) or a local PostgreSQL instance for development

---

## 5. Installation

Clone the repository and install all workspace dependencies from the repository root:

```bash
npm run install:all
```

Generate the Prisma Client:

```bash
npm run prisma:generate
```

---

## 6. Environment Setup

1. Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

2. Update `.env` with your environment values:

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development`, `production`, or `test` |
| `PORT` | Local only | Local backend port (default: `5000`) |
| `FRONTEND_URL` | Yes | Comma-separated allowed CORS origins (e.g., `http://localhost:5173`) |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection string for Prisma runtime |
| `DIRECT_URL` | Recommended | Direct (non-pooled) PostgreSQL connection string for Prisma migrations |
| `VITE_API_BASE_URL` | Optional | Frontend API base URL (default: `/api`) |

> Never commit `.env` files or real credentials to Git. All `.env` files are excluded in `.gitignore`.

---

## 7. Running Locally

Start both backend and frontend together from the repository root:

```bash
npm run dev
```

Or run them independently:

```bash
# Backend only (http://localhost:5000)
npm run dev:backend

# Frontend only (http://localhost:5173)
npm run dev:frontend
```

Verify the health endpoint:

```bash
curl http://localhost:5000/api/health
```

Expected response when PostgreSQL is connected (`HTTP 200`):

```json
{
  "success": true,
  "message": "API is running",
  "data": {
    "api": "healthy",
    "database": "connected"
  }
}
```

Expected response when PostgreSQL is unavailable (`HTTP 503`):

```json
{
  "success": false,
  "message": "API is running, but database is unavailable",
  "data": {
    "api": "healthy",
    "database": "disconnected"
  }
}
```

---

## 8. Running the Build

From the repository root:

```bash
npm run build
```

This validates the backend (generates Prisma Client and checks backend entry modules) and builds the Vite frontend into `frontend/dist`.

---

## 9. Database Setup, Migrations, Seeding & First Admin Initialization

1. Provision a PostgreSQL database on **Neon**, **Supabase**, or locally.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, and `REFRESH_TOKEN_SECRET`.
   Generate strong secrets with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```
3. Apply database migrations (non-destructive):
   ```bash
   npm run prisma:migrate:deploy
   ```
4. Seed system roles (`ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY_MANAGER`) and granular permissions (idempotent):
   ```bash
   npm run prisma:seed
   ```
5. Create the initial **Admin** account securely using environment variables (`INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD` in `.env`):
   ```bash
   npm run setup:admin
   ```
   - Never hardcode Admin credentials or commit `.env` to Git.
   - If an Admin account already exists, `setup:admin` safely skips creation and will not overwrite the existing password.
   - Remove `INITIAL_ADMIN_PASSWORD` from `.env` after initial provisioning.

---

## 10. Vercel Deployment Architecture

This monorepo deploys as a single Vercel project:

- **Frontend**: Built via `npm run build:vercel` (runs `prisma generate` then `vite build`) and served statically from `frontend/dist`.
- **Backend**: Exported from `backend/src/app.js` without calling `app.listen()`, and wrapped by `api/index.js` as a Vercel Node.js Serverless Function.
- **Cookies & Refresh Tokens**: Refresh tokens are stored as SHA-256 hashes in PostgreSQL (`RefreshToken` table — no in-memory server state) and delivered via `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookies scoped to `/api/auth`.
- **Routing (`vercel.json`)**:
  - `/api/(.*)` -> `/api/index.js` (handled by Express)
  - `/((?!api/).*)` -> `/index.html` (React Router SPA fallback; static assets in `frontend/dist` are served first by Vercel)

### Deploying to Vercel
1. Push the repository to GitHub.
2. Import the repository in the Vercel dashboard (keep root directory `.`).
3. Configure Vercel Project Environment Variables: `NODE_ENV=production`, `FRONTEND_URL=https://<your-domain>.vercel.app`, `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN=15m`, `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRES_IN=7d`, and `VITE_API_BASE_URL=/api`.
4. Run `npm run prisma:migrate:deploy`, `npm run prisma:seed`, and `npm run setup:admin` once against your production database.
5. Deploy.

---

## 11. Current Implementation Status

- [x] **Phase 01**: Project Foundation & Architecture (Complete)
- [x] **Phase 02**: UI/UX Design System & Dashboard Layout (Complete)
- [x] **Phase 03**: Authentication, User Management, Roles & Permissions, Audit Logging (Complete)
- [x] **Phase 04**: Categories Hierarchy, Products Catalog & Opening Stock Movements (Complete)
- [x] **Phase 05**: Inventory Management, Stock Movements, Stock Adjustments & Low-Stock Alerts (Complete)
- [x] **Phase 06**: Supplier Management, Purchase Invoices, Atomic Stock Receiving & Weighted Average Cost (Complete)
- [x] **Phase 07**: Sales Management, Point of Sale (POS), Cash Checkout, COGS Snapshots, Receipts & Controlled Cancellation (Complete)
- [ ] **Phase 08+**: Operating Expenses & Financial Reporting (Not started)
