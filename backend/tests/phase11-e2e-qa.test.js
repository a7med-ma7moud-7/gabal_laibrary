import assert from 'node:assert/strict';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-for-gabal-library-12345';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-key-for-gabal-library-12345';
process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.BUSINESS_TIMEZONE = 'Africa/Cairo';

const { setPrismaClientForTesting } = await import('../src/config/database.js');
const { seedDefaultExpenseCategories, seedRolesAndPermissions } = await import('../prisma/seed.js');
const { seedDefaultSettings } = await import('../src/modules/settings/settings.service.js');
const { default: app } = await import('../src/app.js');
const { createInMemoryPrisma } = await import('./inMemoryPrisma.js');

let server;
let baseUrl;
let mockPrisma;
let adminToken;
let managerToken;
let cashierToken;
let inventoryToken;

async function req(path, { method = 'GET', token, body, rawBody, headers = {} } = {}) {
  const h = { 'X-Requested-With': 'XMLHttpRequest', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) h['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: h,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

async function loginAs(username, password) {
  const res = await req('/api/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(res.status, 200);
  return res.data.data.accessToken;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

describe('Phase 11 — Full System Integration, E2E Scenarios, Security & Performance QA', () => {
  before(async () => {
    mockPrisma = createInMemoryPrisma();
    setPrismaClientForTesting(mockPrisma);

    await seedRolesAndPermissions(mockPrisma);
    await seedDefaultExpenseCategories(mockPrisma);
    await seedDefaultSettings(mockPrisma);

    const roles = {};
    for (const name of ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_MANAGER']) {
      roles[name] = await mockPrisma.role.findUnique({ where: { name } });
    }
    const pwHash = await bcrypt.hash('QaPass123!', 4);

    for (const [username, roleName, fullName] of [
      ['qa_admin', 'ADMIN', 'QA Admin'],
      ['qa_manager', 'MANAGER', 'QA Manager'],
      ['qa_cashier', 'CASHIER', 'QA Cashier'],
      ['qa_inv', 'INVENTORY_MANAGER', 'QA Inventory'],
    ]) {
      await mockPrisma.user.create({
        data: {
          fullName,
          username,
          email: `${username}@gabal.local`,
          passwordHash: pwHash,
          roleId: roles[roleName].id,
          isActive: true,
        },
      });
    }

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    adminToken = await loginAs('qa_admin', 'QaPass123!');
    managerToken = await loginAs('qa_manager', 'QaPass123!');
    cashierToken = await loginAs('qa_cashier', 'QaPass123!');
    inventoryToken = await loginAs('qa_inv', 'QaPass123!');
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  describe('Scenario A — New Product + Opening Stock → POS Sale → Inventory → Financial Reports & Dashboard', () => {
    let subCatId;
    let productId;
    let saleId;

    it('executes complete product-to-sale-to-reports journey consistently', async () => {
      const mainRes = await req('/api/categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'QA Books', sortOrder: 1 },
      });
      assert.equal(mainRes.status, 201);

      const subRes = await req('/api/categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'QA Science', parentId: mainRes.data.data.category.id, sortOrder: 1 },
      });
      assert.equal(subRes.status, 201);
      subCatId = subRes.data.data.category.id;

      // Create product with 20 opening stock @ 50 cost, 100 selling
      const prodRes = await req('/api/products', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'QA Physics Guide',
          sku: 'QA-PHY-001',
          barcode: '9780000001111',
          categoryId: subCatId,
          purchasePrice: '50.00',
          sellingPrice: '100.00',
          quantity: 20,
          minStockLevel: 5,
        },
      });
      assert.equal(prodRes.status, 201);
      productId = prodRes.data.data.product.id;

      // POS Search by barcode
      const posSearch = await req('/api/pos/products?search=9780000001111', { token: cashierToken });
      assert.equal(posSearch.status, 200);
      assert.equal(posSearch.data.data.items.length, 1);

      // Complete POS cash sale for 4 units (Gross 400, COGS 200, Gross Profit 200)
      const checkout = await req('/api/pos/checkout', {
        method: 'POST',
        token: cashierToken,
        body: {
          items: [{ productId, quantity: 4 }],
          paymentMethod: 'CASH',
          amountReceived: 400,
          idempotencyKey: 'qa-scenario-a-key-001',
        },
      });
      assert.equal(checkout.status, 201);
      saleId = checkout.data.data.sale.id;

      // Duplicate checkout with same idempotencyKey must NOT double-sell or double-decrement stock
      const dupCheckout = await req('/api/pos/checkout', {
        method: 'POST',
        token: cashierToken,
        body: {
          items: [{ productId, quantity: 4 }],
          paymentMethod: 'CASH',
          amountReceived: 400,
          idempotencyKey: 'qa-scenario-a-key-001',
        },
      });
      assert.ok([200, 201].includes(dupCheckout.status));
      assert.equal(dupCheckout.data.data.sale.id, saleId);

      // Verify Inventory reduced from 20 to 16 (not 12!)
      const prodAfter = await req(`/api/products/${productId}`, { token: adminToken });
      assert.equal(prodAfter.data.data.product.quantity, 16);

      // Verify Financial Reports & Dashboard agree identically
      const todayStr = new Date().toISOString().slice(0, 10);
      const [finRes, dashRes] = await Promise.all([
        req(`/api/reports/financial-summary?startDate=${todayStr}&endDate=${todayStr}`, {
          token: adminToken,
        }),
        req(`/api/dashboard/overview?startDate=${todayStr}&endDate=${todayStr}`, {
          token: adminToken,
        }),
      ]);
      assert.equal(finRes.data.data.metrics.netSalesRevenue, '400.00');
      assert.equal(finRes.data.data.metrics.cogs, '200.00');
      assert.equal(finRes.data.data.metrics.grossProfit, '200.00');
      assert.equal(dashRes.data.data.financial.netSalesRevenue, '400.00');
      assert.equal(dashRes.data.data.financial.cogs, '200.00');
      assert.equal(dashRes.data.data.financial.grossProfit, '200.00');
    });
  });

  describe('Scenario B — Supplier Purchase, Weighted Average Cost (20→30 = 25.00) & Historical COGS Integrity', () => {
    it('computes exact Weighted Average Cost ((10*20)+(10*30))/20 = 25.00 and preserves historical COGS', async () => {
      const cats = await mockPrisma.category.findMany();
      const subCat = cats.find((c) => c.parentId !== null);

      const prodRes = await req('/api/products', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'QA WAC Notebook',
          sku: 'QA-WAC-001',
          categoryId: subCat.id,
          purchasePrice: '20.00',
          sellingPrice: '40.00',
          quantity: 11,
          minStockLevel: 5,
        },
      });
      assert.equal(prodRes.status, 201);
      const wacProductId = prodRes.data.data.product.id;

      // Record a sale of 1 unit at historical cost 20.00 BEFORE receiving new purchase (leaves exactly 10 @ 20.00)
      const preSale = await req('/api/pos/checkout', {
        method: 'POST',
        token: adminToken,
        body: {
          items: [{ productId: wacProductId, quantity: 1 }],
          paymentMethod: 'CASH',
          amountReceived: 40,
        },
      });
      assert.equal(preSale.status, 201);
      const preSaleId = preSale.data.data.sale.id;
      assert.equal(preSale.data.data.sale.items[0].unitCostSnapshot, '20.00');

      const supRes = await req('/api/suppliers', {
        method: 'POST',
        token: inventoryToken,
        body: { name: 'QA Distributor', phone: '01099998888' },
      });
      assert.equal(supRes.status, 201);

      // Draft purchase: 10 units @ 30.00 -> stock MUST remain 10
      const draftRes = await req('/api/purchases', {
        method: 'POST',
        token: inventoryToken,
        body: {
          supplierId: supRes.data.data.supplier.id,
          purchaseDate: new Date().toISOString().slice(0, 10),
          items: [{ productId: wacProductId, quantity: 10, unitCost: 30 }],
        },
      });
      assert.equal(draftRes.status, 201);
      const purchaseId = draftRes.data.data.purchase.id;

      const beforeRecv = await req(`/api/products/${wacProductId}`, { token: adminToken });
      assert.equal(beforeRecv.data.data.product.quantity, 10);

      // Receive purchase -> quantity becomes 20, averageCost becomes ((10*20)+(10*30))/20 = 25.00
      const recvRes = await req(`/api/purchases/${purchaseId}/receive`, {
        method: 'POST',
        token: inventoryToken,
      });
      assert.equal(recvRes.status, 200);

      // Duplicate receive must fail (409 Conflict)
      const dupRecv = await req(`/api/purchases/${purchaseId}/receive`, {
        method: 'POST',
        token: inventoryToken,
      });
      assert.equal(dupRecv.status, 409);

      const afterRecv = await req(`/api/products/${wacProductId}`, { token: adminToken });
      assert.equal(afterRecv.data.data.product.quantity, 20);
      assert.equal(afterRecv.data.data.product.averageCost, '25.00');

      // Historical sale unitCostSnapshot MUST still be 20.00 (never retroactively altered to 25.00!)
      const checkSale = await req(`/api/sales/${preSaleId}`, { token: adminToken });
      assert.equal(checkSale.data.data.sale.items[0].unitCostSnapshot, '20.00');
    });
  });

  describe('Scenario C & D — Sale Cancellation & Expense Voiding Consistency', () => {
    it('restores stock once on sale cancellation and excludes voided expenses from Net Profit', async () => {
      const prod = (await mockPrisma.product.findMany()).find((p) => p.sku === 'QA-PHY-001');
      const qtyBefore = prod.quantity;

      // Complete sale of 2 units
      const saleRes = await req('/api/pos/checkout', {
        method: 'POST',
        token: adminToken,
        body: {
          items: [{ productId: prod.id, quantity: 2 }],
          paymentMethod: 'CASH',
          amountReceived: 200,
        },
      });
      assert.equal(saleRes.status, 201);
      const saleId = saleRes.data.data.sale.id;

      // Cancel sale with reason
      const cancelRes = await req(`/api/sales/${saleId}/cancel`, {
        method: 'POST',
        token: managerToken,
        body: { cancellationReason: 'QA test cancellation' },
      });
      assert.equal(cancelRes.status, 200);

      // Double cancel rejected
      const dupCancel = await req(`/api/sales/${saleId}/cancel`, {
        method: 'POST',
        token: managerToken,
        body: { cancellationReason: 'Again' },
      });
      assert.equal(dupCancel.status, 400);

      // Stock restored exactly to qtyBefore
      const prodAfter = await req(`/api/products/${prod.id}`, { token: adminToken });
      assert.equal(prodAfter.data.data.product.quantity, qtyBefore);

      // Expense -> Net Profit -> Void Expense -> Net Profit Restored
      const todayStr = new Date().toISOString().slice(0, 10);
      const beforeExp = await req(
        `/api/reports/financial-summary?startDate=${todayStr}&endDate=${todayStr}`,
        { token: adminToken }
      );
      const netBefore = Number(beforeExp.data.data.metrics.netProfit);

      const expCats = await req('/api/expense-categories', { token: adminToken });
      const rentCatId = expCats.data.data.categories.find((c) => c.name === 'Rent').id;

      const expRes = await req('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: {
          categoryId: rentCatId,
          title: 'QA Temp Expense',
          amount: 50,
          expenseDate: todayStr,
        },
      });
      assert.equal(expRes.status, 201);
      const expId = expRes.data.data.expense.id;

      const withExp = await req(
        `/api/reports/financial-summary?startDate=${todayStr}&endDate=${todayStr}`,
        { token: adminToken }
      );
      assert.equal(Number(withExp.data.data.metrics.netProfit), netBefore - 50);

      // Void expense
      const voidRes = await req(`/api/expenses/${expId}/void`, {
        method: 'POST',
        token: adminToken,
        body: { voidReason: 'QA void test' },
      });
      assert.equal(voidRes.status, 200);

      const afterVoid = await req(
        `/api/reports/financial-summary?startDate=${todayStr}&endDate=${todayStr}`,
        { token: adminToken }
      );
      assert.equal(Number(afterVoid.data.data.metrics.netProfit), netBefore);
    });
  });

  describe('Scenario E — 4-Role Authorization Matrix & Security Validation', () => {
    it('enforces direct-API RBAC across all 4 roles and rejects malformed/invalid requests', async () => {
      // Users management: ADMIN only
      assert.equal((await req('/api/users', { token: adminToken })).status, 200);
      assert.equal((await req('/api/users', { token: managerToken })).status, 403);
      assert.equal((await req('/api/users', { token: cashierToken })).status, 403);
      assert.equal((await req('/api/users', { token: inventoryToken })).status, 403);

      // Financial reports: ADMIN & MANAGER only
      assert.equal((await req('/api/reports/financial-summary', { token: adminToken })).status, 200);
      assert.equal((await req('/api/reports/financial-summary', { token: managerToken })).status, 200);
      assert.equal((await req('/api/reports/financial-summary', { token: cashierToken })).status, 403);
      assert.equal((await req('/api/reports/financial-summary', { token: inventoryToken })).status, 403);

      // Settings: ADMIN, MANAGER (read), INVENTORY_MANAGER (read + inventory update); CASHIER denied
      assert.equal((await req('/api/settings', { token: adminToken })).status, 200);
      assert.equal((await req('/api/settings', { token: managerToken })).status, 200);
      assert.equal((await req('/api/settings', { token: inventoryToken })).status, 200);
      assert.equal((await req('/api/settings', { token: cashierToken })).status, 403);

      // Audit logs: ADMIN & MANAGER only
      assert.equal((await req('/api/audit-logs', { token: adminToken })).status, 200);
      assert.equal((await req('/api/audit-logs', { token: managerToken })).status, 200);
      assert.equal((await req('/api/audit-logs', { token: cashierToken })).status, 403);
      assert.equal((await req('/api/audit-logs', { token: inventoryToken })).status, 403);

      // Negative API security checks
      // 1. Malformed JSON -> 400
      const badJson = await req('/api/auth/login', {
        method: 'POST',
        rawBody: '{"username": broken-json',
      });
      assert.equal(badJson.status, 400);

      // 2. Invalid Bearer token -> 401
      const badJwt = await req('/api/dashboard/overview', { token: 'invalid.jwt.token' });
      assert.equal(badJwt.status, 401);

      // 3. No currency modification endpoint -> 404
      assert.equal(
        (await req('/api/settings/currency', { method: 'PUT', token: adminToken, body: { code: 'USD' } }))
          .status,
        404
      );

      // 4. Password hashes never leaked in users list
      const usersRes = await req('/api/users', { token: adminToken });
      for (const u of usersRes.data.data.items || []) {
        assert.equal(u.passwordHash, undefined);
      }
    });
  });

  describe('Performance Benchmark — Representative Dataset Latencies', () => {
    it('meets p95 latency targets across dashboard, financial reports, POS search, and audit logs', async () => {
      const cats = await mockPrisma.category.findMany();
      const subCat = cats.find((c) => c.parentId !== null);
      const expCats = await mockPrisma.expenseCategory.findMany();
      const adminRec = (await mockPrisma.user.findMany()).find((u) => u.username === 'qa_admin');

      // Seed representative dataset: 50 products, 30 sales, 20 expenses
      const prodIds = [];
      for (let i = 1; i <= 50; i++) {
        const p = await mockPrisma.product.create({
          data: {
            sku: `PERF-${String(i).padStart(3, '0')}`,
            name: `Perf Book ${i}`,
            categoryId: subCat.id,
            purchasePrice: '30.00',
            averageCost: '30.00',
            sellingPrice: '60.00',
            quantity: 50,
            minStockLevel: 5,
            isActive: true,
          },
        });
        prodIds.push(p.id);
      }

      const today = new Date();
      for (let i = 1; i <= 30; i++) {
        const s = await mockPrisma.sale.create({
          data: {
            saleNumber: `SAL-PERF-${String(i).padStart(5, '0')}`,
            status: 'COMPLETED',
            saleDate: today,
            subtotal: '120.00',
            itemDiscountTotal: '0.00',
            invoiceDiscount: '0.00',
            discountAmount: '0.00',
            totalAmount: '120.00',
            totalCost: '60.00',
            amountReceived: '120.00',
            changeAmount: '0.00',
            paymentMethod: 'CASH',
            cashierId: adminRec.id,
          },
        });
        await mockPrisma.saleItem.create({
          data: {
            saleId: s.id,
            productId: prodIds[i % prodIds.length],
            productNameSnapshot: `Perf Book ${(i % prodIds.length) + 1}`,
            skuSnapshot: `PERF-${String((i % prodIds.length) + 1).padStart(3, '0')}`,
            quantity: 2,
            unitPrice: '60.00',
            unitCostSnapshot: '30.00',
            lineSubtotal: '120.00',
            lineDiscount: '0.00',
            lineTotal: '120.00',
            lineCostTotal: '60.00',
          },
        });
      }

      for (let i = 1; i <= 20; i++) {
        await mockPrisma.expense.create({
          data: {
            expenseNumber: `EXP-PERF-${String(i).padStart(5, '0')}`,
            categoryId: expCats[i % expCats.length].id,
            title: `Perf Expense ${i}`,
            amount: '25.00',
            expenseDate: today,
            paymentMethod: 'CASH',
            status: 'RECORDED',
            createdById: adminRec.id,
          },
        });
      }

      const todayStr = today.toISOString().slice(0, 10);
      const endpoints = [
        { name: 'dashboard_overview', url: `/api/dashboard/overview?startDate=${todayStr}&endDate=${todayStr}`, maxP95: 1000 },
        { name: 'financial_summary', url: `/api/reports/financial-summary?startDate=${todayStr}&endDate=${todayStr}`, maxP95: 500 },
        { name: 'pos_search', url: '/api/pos/products?search=Perf', maxP95: 500 },
        { name: 'audit_logs', url: '/api/audit-logs?page=1&limit=20', maxP95: 500 },
      ];

      for (const ep of endpoints) {
        const times = [];
        for (let r = 0; r < 15; r++) {
          const t0 = performance.now();
          const res = await req(ep.url, { token: adminToken });
          const elapsed = performance.now() - t0;
          assert.equal(res.status, 200);
          times.push(elapsed);
        }
        times.sort((a, b) => a - b);
        const p50 = percentile(times, 50);
        const p95 = percentile(times, 95);
        console.log(`[PERF] ${ep.name}: p50=${p50}ms, p95=${p95}ms (n=15)`);
        assert.ok(p95 < ep.maxP95, `${ep.name} p95 (${p95}ms) exceeded ${ep.maxP95}ms`);
      }
    });
  });
});
