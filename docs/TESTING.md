# Gabal Library — Testing & QA Environment Guide

## 1. Test Architecture
- **Backend Automated Suite (`npm run test:backend`)**: Uses Node.js built-in `node:test` + `node:assert/strict` running real Express HTTP requests against an isolated in-memory Prisma test database (`backend/tests/inMemoryPrisma.js`) with `NODE_ENV=test` and dedicated test-only JWT secrets. Zero production credentials or live database mutations are ever touched.
- **Frontend Automated Suite (`npm run test:frontend`)**: Uses Node.js `node:test` to verify fixed `EGP` currency formatting, full Arabic/English locale key parity, mandatory Arabic accounting terminology, and date/number formatters.
- **Live Browser E2E QA**: Runs the real Vite frontend (`http://localhost:5173`) against an isolated test backend (`http://localhost:5000`) seeded with reproducible fixtures.

## 2. Running All Automated Checks
```bash
# Run all backend & frontend automated tests
npm test

# Run backend suites only (Phases 03–11)
npm run test:backend

# Run frontend tests only
npm run test:frontend

# Validate Prisma schema, backend syntax & build production frontend
npm run build

# Check production dependency advisories
npm audit --omit=dev
```

## 3. Running Against an Isolated PostgreSQL Test Database
When a PostgreSQL instance is available:
1. Create a dedicated database (never production), e.g., `gabal_library_test`.
2. Set `DATABASE_URL` and `DIRECT_URL` in a local `.env.test` file.
3. Run:
   ```bash
   npx prisma migrate deploy --schema=backend/prisma/schema.prisma
   npm --workspace=backend run prisma:seed
   ```

## 4. CI Pipeline
Automated checks are defined in [ci.yml](file:///c:/Users/qc/OneDrive/Desktop/gabal%20library/.github/workflows/ci.yml) and run on every push and pull request targeting `main`/`master`.
