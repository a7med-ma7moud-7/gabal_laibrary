import assert from 'node:assert/strict';
import http from 'node:http';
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
const { default: app } = await import('../src/app.js');
const { createInMemoryPrisma } = await import('./inMemoryPrisma.js');

let server;
let baseUrl;
let mockPrisma;
let adminToken;
let managerToken;
let cashierToken;
let inventoryToken;
let testProductId;
let testSupplierId;

async function request(path, { method = 'GET', token, body, headers = {} } = {}) {
  const reqHeaders = {
    'X-Requested-With': 'XMLHttpRequest',
    ...headers,
  };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) reqHeaders['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
}

async function loginAs(username, password) {
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  assert.equal(res.status, 200, `Login failed for ${username}: ${JSON.stringify(res.data)}`);
  return res.data.data.accessToken;
}

describe('Phase 08 — Expenses Management & Financial Reports', () => {
  before(async () => {
    mockPrisma = createInMemoryPrisma();
    setPrismaClientForTesting(mockPrisma);

    await seedRolesAndPermissions(mockPrisma);
    await seedDefaultExpenseCategories(mockPrisma);

    const adminRole = await mockPrisma.role.findUnique({ where: { name: 'ADMIN' } });
    const managerRole = await mockPrisma.role.findUnique({ where: { name: 'MANAGER' } });
    const cashierRole = await mockPrisma.role.findUnique({ where: { name: 'CASHIER' } });
    const invRole = await mockPrisma.role.findUnique({ where: { name: 'INVENTORY_MANAGER' } });

    const pwHash = await bcrypt.hash('TestPass123', 4);
    await mockPrisma.user.create({
      data: {
        fullName: 'Admin User',
        username: 'admin',
        email: 'admin@gabal.local',
        passwordHash: pwHash,
        roleId: adminRole.id,
        status: 'ACTIVE',
      },
    });
    await mockPrisma.user.create({
      data: {
        fullName: 'Manager User',
        username: 'manager',
        email: 'manager@gabal.local',
        passwordHash: pwHash,
        roleId: managerRole.id,
        status: 'ACTIVE',
      },
    });
    await mockPrisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier',
        email: 'cashier@gabal.local',
        passwordHash: pwHash,
        roleId: cashierRole.id,
        status: 'ACTIVE',
      },
    });
    await mockPrisma.user.create({
      data: {
        fullName: 'Inventory User',
        username: 'invuser',
        email: 'inv@gabal.local',
        passwordHash: pwHash,
        roleId: invRole.id,
        status: 'ACTIVE',
      },
    });

    // Seed a product category, product (cost 50, selling 100, stock 50), and supplier
    const prodCat = await mockPrisma.category.create({
      data: { name: 'Books', nameAr: 'كتب', slug: 'books', isActive: true },
    });
    const product = await mockPrisma.product.create({
      data: {
        sku: 'BK-FIN-001',
        name: 'Accounting Fundamentals',
        nameAr: 'أساسيات المحاسبة',
        categoryId: prodCat.id,
        costPrice: '50.00',
        averageCost: '50.00',
        sellingPrice: '100.00',
        quantity: 50,
        minStockLevel: 5,
        isActive: true,
      },
    });
    testProductId = product.id;

    const supplier = await mockPrisma.supplier.create({
      data: { name: 'Al-Shorouk Books', phone: '01000000001', isActive: true },
    });
    testSupplierId = supplier.id;

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    adminToken = await loginAs('admin', 'TestPass123');
    managerToken = await loginAs('manager', 'TestPass123');
    cashierToken = await loginAs('cashier', 'TestPass123');
    inventoryToken = await loginAs('invuser', 'TestPass123');
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  describe('1. Expense Categories', () => {
    it('seeds 11 default categories idempotently', async () => {
      await seedDefaultExpenseCategories(mockPrisma); // second call must be idempotent
      const res = await request('/api/expense-categories', { token: adminToken });
      assert.equal(res.status, 200);
      assert.equal(res.data.data.categories.length, 11);
    });

    it('creates, prevents duplicates, updates, toggles status, and enforces safe delete', async () => {
      const createRes = await request('/api/expense-categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Packaging Supplies', nameAr: 'مستلزمات التغليف', description: 'Bags and tape' },
      });
      assert.equal(createRes.status, 201);
      const catId = createRes.data.data.category.id;

      // Duplicate case-insensitive rejected
      const dupRes = await request('/api/expense-categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'packaging supplies' },
      });
      assert.equal(dupRes.status, 409);

      // Update category
      const updRes = await request(`/api/expense-categories/${catId}`, {
        method: 'PATCH',
        token: adminToken,
        body: { description: 'Updated packaging supplies' },
      });
      assert.equal(updRes.status, 200);
      assert.equal(updRes.data.data.category.description, 'Updated packaging supplies');
      assert.equal(updRes.data.data.category.nameAr, 'مستلزمات التغليف'); // preserved

      // Deactivate category
      const statusRes = await request(`/api/expense-categories/${catId}/status`, {
        method: 'PATCH',
        token: adminToken,
        body: { isActive: false },
      });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.data.data.category.isActive, false);

      // Reject creating expense in inactive category
      const expInactiveRes = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: {
          categoryId: catId,
          title: 'Paper Bags',
          amount: 50,
          expenseDate: '2026-06-10',
        },
      });
      assert.equal(expInactiveRes.status, 400);

      // Unused category can be safely deleted
      const delRes = await request(`/api/expense-categories/${catId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(delRes.status, 200);
    });
  });

  describe('2. Operating Expenses Lifecycle', () => {
    let rentCatId;
    let expenseId;

    before(async () => {
      const catsRes = await request('/api/expense-categories', { token: adminToken });
      rentCatId = catsRes.data.data.categories.find((c) => c.name === 'Rent').id;
    });

    it('rejects invalid expense inputs (missing title, zero/negative amount)', async () => {
      const noTitle = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: rentCatId, amount: 100, expenseDate: '2026-06-05' },
      });
      assert.equal(noTitle.status, 400);

      const zeroAmt = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: rentCatId, title: 'Zero', amount: 0, expenseDate: '2026-06-05' },
      });
      assert.equal(zeroAmt.status, 400);

      const negAmt = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: rentCatId, title: 'Negative', amount: -25, expenseDate: '2026-06-05' },
      });
      assert.equal(negAmt.status, 400);
    });

    it('creates, edits recorded expense, blocks category delete, and enforces void rules', async () => {
      const createRes = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: {
          categoryId: rentCatId,
          title: 'Temporary Maintenance Test',
          amount: 120.5,
          expenseDate: '2026-05-10',
          referenceNumber: 'REC-001',
          notes: 'Initial note',
        },
      });
      assert.equal(createRes.status, 201);
      assert.match(createRes.data.data.expense.expenseNumber, /^EXP-\d{4}-\d{5}$/);
      assert.equal(createRes.data.data.expense.status, 'RECORDED');
      assert.equal(createRes.data.data.expense.paymentMethod, 'CASH');
      expenseId = createRes.data.data.expense.id;

      // Category with expenses cannot be deleted
      const delCatRes = await request(`/api/expense-categories/${rentCatId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(delCatRes.status, 400);

      // Edit recorded expense
      const editRes = await request(`/api/expenses/${expenseId}`, {
        method: 'PATCH',
        token: managerToken,
        body: { amount: 150.0, title: 'Updated Maintenance Test' },
      });
      assert.equal(editRes.status, 200);
      assert.equal(editRes.data.data.expense.amount, '150.00');
      assert.equal(editRes.data.data.expense.referenceNumber, 'REC-001'); // omitted field preserved

      // Reject void without reason
      const badVoidRes = await request(`/api/expenses/${expenseId}/void`, {
        method: 'POST',
        token: adminToken,
        body: { voidReason: '' },
      });
      assert.equal(badVoidRes.status, 400);

      // Void with valid reason
      const voidRes = await request(`/api/expenses/${expenseId}/void`, {
        method: 'POST',
        token: adminToken,
        body: { voidReason: 'Entered duplicate receipt by mistake' },
      });
      assert.equal(voidRes.status, 200);
      assert.equal(voidRes.data.data.expense.status, 'VOIDED');
      assert.equal(voidRes.data.data.expense.voidReason, 'Entered duplicate receipt by mistake');

      // Reject editing voided expense
      const editVoided = await request(`/api/expenses/${expenseId}`, {
        method: 'PATCH',
        token: adminToken,
        body: { amount: 200 },
      });
      assert.equal(editVoided.status, 400);

      // Reject voiding already voided expense
      const doubleVoid = await request(`/api/expenses/${expenseId}/void`, {
        method: 'POST',
        token: adminToken,
        body: { voidReason: 'Trying again' },
      });
      assert.equal(doubleVoid.status, 400);
    });

    it('exports expenses CSV with UTF-8 BOM', async () => {
      const res = await fetch(`${baseUrl}/api/expenses/export?startDate=2026-05-01&endDate=2026-05-31`, {
        headers: { Authorization: `Bearer ${adminToken}`, 'X-Requested-With': 'XMLHttpRequest' },
      });
      assert.equal(res.status, 200);
      assert.ok(res.headers.get('content-type').includes('text/csv'));
      const buf = Buffer.from(await res.arrayBuffer());
      assert.equal(buf[0], 0xef);
      assert.equal(buf[1], 0xbb);
      assert.equal(buf[2], 0xbf);
      const text = buf.toString('utf8');
      assert.ok(text.includes('Expense Number'));
      assert.ok(text.includes('Updated Maintenance Test'));
    });
  });

  describe('3. Financial Reports Accuracy, Exclusions & Accounting Integrity', () => {
    let rentCatId;
    let elecCatId;
    let completedSaleId;

    before(async () => {
      const catsRes = await request('/api/expense-categories', { token: adminToken });
      rentCatId = catsRes.data.data.categories.find((c) => c.name === 'Rent').id;
      elecCatId = catsRes.data.data.categories.find((c) => c.name === 'Electricity').id;

      // Create known-value COMPLETED sale in June 2026:
      // 10 units @ 100.00 = 1000.00 gross, itemDiscount = 50.00, invoiceDiscount = 50.00
      // Net Sales = 900.00, COGS = 10 * 50.00 = 500.00, Gross Profit = 400.00
      const saleRes = await request('/api/pos/checkout', {
        method: 'POST',
        token: adminToken,
        body: {
          items: [
            {
              productId: testProductId,
              quantity: 10,
              lineDiscount: 50,
            },
          ],
          invoiceDiscount: 50,
          paymentMethod: 'CASH',
          amountReceived: 900,
        },
      });
      assert.equal(saleRes.status, 201, `Sale creation failed: ${JSON.stringify(saleRes.data)}`);
      completedSaleId = saleRes.data.data.sale.id;

      // Pin saleDate to 2026-06-15T12:00:00Z
      const rawSale = (await mockPrisma.sale.findMany()).find((s) => s.id === completedSaleId);
      assert.ok(rawSale);
      await mockPrisma.sale.updateMany({
        where: { id: completedSaleId },
        data: { saleDate: new Date('2026-06-15T12:00:00Z') },
      });

      // Create a CANCELLED sale in June 2026 (must be excluded from all metrics)
      const cancelSaleRes = await request('/api/pos/checkout', {
        method: 'POST',
        token: adminToken,
        body: {
          items: [{ productId: testProductId, quantity: 2 }],
          paymentMethod: 'CASH',
          amountReceived: 200,
        },
      });
      assert.equal(cancelSaleRes.status, 201);
      const cancelledSaleId = cancelSaleRes.data.data.sale.id;
      await mockPrisma.sale.updateMany({
        where: { id: cancelledSaleId },
        data: { saleDate: new Date('2026-06-16T12:00:00Z') },
      });
      const cancelRes = await request(`/api/sales/${cancelledSaleId}/cancel`, {
        method: 'POST',
        token: adminToken,
        body: { cancellationReason: 'Customer returned immediately' },
      });
      assert.equal(cancelRes.status, 200);

      // Create a DRAFT purchase AND a RECEIVED purchase in June 2026 at a HIGHER unit cost (80.00)
      // Must NOT count as Operating Expenses AND must NOT retroactively alter COGS of completedSaleId!
      const draftPurch = await request('/api/purchases', {
        method: 'POST',
        token: adminToken,
        body: {
          supplierId: testSupplierId,
          purchaseDate: '2026-06-18',
          items: [{ productId: testProductId, quantity: 10, unitCost: 80 }],
        },
      });
      assert.equal(draftPurch.status, 201);

      const recvPurch = await request('/api/purchases', {
        method: 'POST',
        token: adminToken,
        body: {
          supplierId: testSupplierId,
          purchaseDate: '2026-06-18',
          items: [{ productId: testProductId, quantity: 10, unitCost: 80 }],
        },
      });
      assert.equal(recvPurch.status, 201);
      const receiveRes = await request(`/api/purchases/${recvPurch.data.data.purchase.id}/receive`, {
        method: 'POST',
        token: adminToken,
      });
      assert.equal(receiveRes.status, 200);

      // Create RECORDED operating expenses in June 2026: Rent 100.00 + Electricity 75.00 = 175.00
      const e1 = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: rentCatId, title: 'June Rent', amount: 100, expenseDate: '2026-06-01' },
      });
      assert.equal(e1.status, 201);

      const e2 = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: {
          categoryId: elecCatId,
          title: 'June Electricity',
          amount: 75,
          expenseDate: '2026-06-15',
        },
      });
      assert.equal(e2.status, 201);

      // Create a VOIDED expense in June 2026 (must be excluded)
      const eVoid = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: elecCatId, title: 'Wrong Bill', amount: 999, expenseDate: '2026-06-20' },
      });
      assert.equal(eVoid.status, 201);
      const voided = await request(`/api/expenses/${eVoid.data.data.expense.id}/void`, {
        method: 'POST',
        token: adminToken,
        body: { voidReason: 'Wrong amount entered' },
      });
      assert.equal(voided.status, 200);

      // Create an out-of-range expense in July 2026 (must be excluded from June query)
      const eOut = await request('/api/expenses', {
        method: 'POST',
        token: adminToken,
        body: { categoryId: rentCatId, title: 'July Rent', amount: 500, expenseDate: '2026-07-01' },
      });
      assert.equal(eOut.status, 201);
    });

    it('computes exact known Profit & Loss values and excludes cancelled sales, voided expenses, purchases, and future cost changes', async () => {
      const res = await request(
        '/api/reports/financial-summary?startDate=2026-06-01&endDate=2026-06-30',
        { token: adminToken }
      );
      assert.equal(res.status, 200);
      const { metrics, counts } = res.data.data;

      assert.equal(metrics.grossSalesRevenue, '1000.00');
      assert.equal(metrics.itemDiscounts, '50.00');
      assert.equal(metrics.invoiceDiscounts, '50.00');
      assert.equal(metrics.salesDiscounts, '100.00');
      assert.equal(metrics.netSalesRevenue, '900.00');
      assert.equal(metrics.cogs, '500.00'); // Historical snapshot preserved despite later purchase at 80.00!
      assert.equal(metrics.grossProfit, '400.00');
      assert.equal(metrics.operatingExpenses, '175.00'); // Voided 999, Purchases, and July 500 all excluded!
      assert.equal(metrics.netProfit, '225.00');
      assert.equal(metrics.grossMarginPercent, '44.44');
      assert.equal(metrics.netMarginPercent, '25.00');

      assert.equal(counts.completedSalesCount, 1);
      assert.equal(counts.cancelledSalesCount, 1);
      assert.equal(counts.recordedExpensesCount, 2);
      assert.equal(counts.voidedExpensesCount, 1);
      assert.equal(counts.totalItemsSold, 10);
    });

    it('returns daily trends for <= 62 days and monthly trends for > 62 days', async () => {
      const dailyRes = await request(
        '/api/reports/financial-trends?startDate=2026-06-01&endDate=2026-06-30',
        { token: managerToken }
      );
      assert.equal(dailyRes.status, 200);
      assert.equal(dailyRes.data.data.period.granularity, 'daily');
      assert.equal(dailyRes.data.data.series.length, 30);

      const june15 = dailyRes.data.data.series.find((d) => d.period === '2026-06-15');
      assert.equal(june15.netSalesRevenue, 900);
      assert.equal(june15.cogs, 500);
      assert.equal(june15.operatingExpenses, 75);
      assert.equal(june15.netProfit, 325);

      const monthlyRes = await request(
        '/api/reports/financial-trends?startDate=2026-01-01&endDate=2026-07-31',
        { token: managerToken }
      );
      assert.equal(monthlyRes.status, 200);
      assert.equal(monthlyRes.data.data.period.granularity, 'monthly');
      assert.equal(monthlyRes.data.data.series.length, 7);

      const juneBucket = monthlyRes.data.data.series.find((d) => d.period === '2026-06');
      assert.equal(juneBucket.netProfit, 225);
    });

    it('groups expenses by category accurately and exports financial summary CSV', async () => {
      const catRes = await request(
        '/api/reports/expenses-by-category?startDate=2026-06-01&endDate=2026-06-30',
        { token: adminToken }
      );
      assert.equal(catRes.status, 200);
      assert.equal(catRes.data.data.totalOperatingExpenses, '175.00');
      assert.equal(catRes.data.data.categories.length, 2);
      assert.equal(catRes.data.data.categories[0].categoryName, 'Rent');
      assert.equal(catRes.data.data.categories[0].totalAmount, '100.00');
      assert.equal(catRes.data.data.categories[1].categoryName, 'Electricity');
      assert.equal(catRes.data.data.categories[1].totalAmount, '75.00');

      const vsRes = await request(
        '/api/reports/sales-vs-expenses?startDate=2026-06-01&endDate=2026-06-30',
        { token: adminToken }
      );
      assert.equal(vsRes.status, 200);
      assert.equal(vsRes.data.data.series.length, 30);

      const csvRes = await fetch(
        `${baseUrl}/api/reports/financial-summary/export?startDate=2026-06-01&endDate=2026-06-30`,
        { headers: { Authorization: `Bearer ${adminToken}`, 'X-Requested-With': 'XMLHttpRequest' } }
      );
      assert.equal(csvRes.status, 200);
      const csvBuf = Buffer.from(await csvRes.arrayBuffer());
      assert.equal(csvBuf[0], 0xef);
      assert.equal(csvBuf[1], 0xbb);
      assert.equal(csvBuf[2], 0xbf);
      assert.ok(csvBuf.toString('utf8').includes('Net Profit,225.00'));
    });

    it('rejects invalid date range (startDate > endDate)', async () => {
      const res = await request(
        '/api/reports/financial-summary?startDate=2026-07-01&endDate=2026-06-01',
        { token: adminToken }
      );
      assert.equal(res.status, 400);
    });
  });

  describe('4. RBAC Permission Enforcement', () => {
    it('denies CASHIER and INVENTORY_MANAGER access to expenses and financial reports', async () => {
      for (const token of [cashierToken, inventoryToken]) {
        const expRes = await request('/api/expenses', { token });
        assert.equal(expRes.status, 403);

        const catRes = await request('/api/expense-categories', { token });
        assert.equal(catRes.status, 403);

        const repRes = await request('/api/reports/financial-summary', { token });
        assert.equal(repRes.status, 403);

        const expCsv = await request('/api/reports/financial-summary/export', { token });
        assert.equal(expCsv.status, 403);
      }
    });
  });
});
