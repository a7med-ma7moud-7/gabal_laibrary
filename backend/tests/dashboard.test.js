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
let cashierToken;
let inventoryToken;

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function loginAs(username, password) {
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  assert.equal(res.status, 200);
  return res.data.data.accessToken;
}

describe('Phase 09 — Dashboard & Business Analytics API', () => {
  before(async () => {
    mockPrisma = createInMemoryPrisma();
    setPrismaClientForTesting(mockPrisma);

    await seedRolesAndPermissions(mockPrisma);
    await seedDefaultExpenseCategories(mockPrisma);

    const adminRole = await mockPrisma.role.findUnique({ where: { name: 'ADMIN' } });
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
        fullName: 'Inventory Manager',
        username: 'invuser',
        email: 'inv@gabal.local',
        passwordHash: pwHash,
        roleId: invRole.id,
        status: 'ACTIVE',
      },
    });

    // Categories: Books -> Programming, Stationery -> Pens
    const booksMain = await mockPrisma.category.create({ data: { name: 'Books', sortOrder: 1 } });
    const progSub = await mockPrisma.category.create({
      data: { name: 'Programming', parentId: booksMain.id, sortOrder: 1 },
    });
    const statMain = await mockPrisma.category.create({ data: { name: 'Stationery', sortOrder: 2 } });

    // Products:
    // 1. In-stock book (qty 50, min 5, cost 50, price 100)
    const bookProd = await mockPrisma.product.create({
      data: {
        sku: 'BK-DASH-01',
        name: 'Clean Architecture',
        categoryId: progSub.id,
        purchasePrice: '50.00',
        averageCost: '50.00',
        sellingPrice: '100.00',
        quantity: 50,
        minStockLevel: 5,
        isActive: true,
      },
    });
    // 2. Low-stock pen (qty 3, min 10)
    await mockPrisma.product.create({
      data: {
        sku: 'ST-DASH-02',
        name: 'Blue Gel Pen',
        categoryId: statMain.id,
        purchasePrice: '4.00',
        averageCost: '4.00',
        sellingPrice: '10.00',
        quantity: 3,
        minStockLevel: 10,
        isActive: true,
      },
    });
    // 3. Out-of-stock notebook (qty 0, min 5)
    await mockPrisma.product.create({
      data: {
        sku: 'ST-DASH-03',
        name: 'Spiral Notebook',
        categoryId: statMain.id,
        purchasePrice: '20.00',
        averageCost: '20.00',
        sellingPrice: '35.00',
        quantity: 0,
        minStockLevel: 5,
        isActive: true,
      },
    });
    // 4. Inactive product (must be excluded from active inventory counts)
    await mockPrisma.product.create({
      data: {
        sku: 'INACT-01',
        name: 'Archived Item',
        categoryId: statMain.id,
        purchasePrice: '10.00',
        averageCost: '10.00',
        sellingPrice: '20.00',
        quantity: 100,
        minStockLevel: 5,
        isActive: false,
      },
    });

    const supplier = await mockPrisma.supplier.create({
      data: { name: 'Al-Shorouk Supplier', phone: '01012345678', isActive: true },
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    adminToken = await loginAs('admin', 'TestPass123');
    cashierToken = await loginAs('cashier', 'TestPass123');
    inventoryToken = await loginAs('invuser', 'TestPass123');

    // === Financial Consistency Fixture (June 2026) ===
    // 1. Completed Sale: 10 units @ 100 = 1000 gross, itemDisc 50, invDisc 50 => Net 900, COGS 500, Gross Profit 400
    const saleRes = await request('/api/pos/checkout', {
      method: 'POST',
      token: adminToken,
      body: {
        items: [{ productId: bookProd.id, quantity: 10, lineDiscount: 50 }],
        invoiceDiscount: 50,
        paymentMethod: 'CASH',
        amountReceived: 900,
      },
    });
    assert.equal(saleRes.status, 201);
    await mockPrisma.sale.updateMany({
      where: { id: saleRes.data.data.sale.id },
      data: { saleDate: new Date('2026-06-15T12:00:00Z') },
    });

    // 2. Cancelled Sale (must be excluded)
    const cancelSaleRes = await request('/api/pos/checkout', {
      method: 'POST',
      token: adminToken,
      body: {
        items: [{ productId: bookProd.id, quantity: 2 }],
        paymentMethod: 'CASH',
        amountReceived: 200,
      },
    });
    assert.equal(cancelSaleRes.status, 201);
    const cancelledId = cancelSaleRes.data.data.sale.id;
    await mockPrisma.sale.updateMany({
      where: { id: cancelledId },
      data: { saleDate: new Date('2026-06-16T12:00:00Z') },
    });
    await request(`/api/sales/${cancelledId}/cancel`, {
      method: 'POST',
      token: adminToken,
      body: { cancellationReason: 'Customer changed mind' },
    });

    // 3. Purchases: 1 DRAFT (excluded), 1 CANCELLED (excluded), 1 RECEIVED (included in purchases KPI ONLY)
    const draftP = await request('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier.id,
        purchaseDate: '2026-06-10',
        items: [{ productId: bookProd.id, quantity: 5, unitCost: 60 }],
      },
    });
    assert.equal(draftP.status, 201);

    const cancelP = await request('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier.id,
        purchaseDate: '2026-06-11',
        items: [{ productId: bookProd.id, quantity: 5, unitCost: 60 }],
      },
    });
    assert.equal(cancelP.status, 201);
    await request(`/api/purchases/${cancelP.data.data.purchase.id}/cancel`, {
      method: 'POST',
      token: adminToken,
      body: { cancellationReason: 'Duplicate' },
    });

    const recvP = await request('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier.id,
        purchaseDate: '2026-06-18',
        items: [{ productId: bookProd.id, quantity: 10, unitCost: 60 }],
      },
    });
    assert.equal(recvP.status, 201);
    const recvRes = await request(`/api/purchases/${recvP.data.data.purchase.id}/receive`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(recvRes.status, 200);

    // 4. Expenses: Rent 100 + Electricity 75 = 175 RECORDED; plus 1 VOIDED 999 (excluded)
    const catsRes = await request('/api/expense-categories', { token: adminToken });
    const rentCat = catsRes.data.data.categories.find((c) => c.name === 'Rent');
    const elecCat = catsRes.data.data.categories.find((c) => c.name === 'Electricity');

    await request('/api/expenses', {
      method: 'POST',
      token: adminToken,
      body: { categoryId: rentCat.id, title: 'June Rent', amount: 100, expenseDate: '2026-06-05' },
    });
    await request('/api/expenses', {
      method: 'POST',
      token: adminToken,
      body: { categoryId: elecCat.id, title: 'June Electricity', amount: 75, expenseDate: '2026-06-15' },
    });
    const voidExp = await request('/api/expenses', {
      method: 'POST',
      token: adminToken,
      body: { categoryId: elecCat.id, title: 'Wrong Expense', amount: 999, expenseDate: '2026-06-20' },
    });
    await request(`/api/expenses/${voidExp.data.data.expense.id}/void`, {
      method: 'POST',
      token: adminToken,
      body: { voidReason: 'Wrong entry' },
    });
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('matches Phase 08 financial summary 100% identically and computes exact KPIs', async () => {
    const [dashRes, reportRes] = await Promise.all([
      request('/api/dashboard/overview?startDate=2026-06-01&endDate=2026-06-30', { token: adminToken }),
      request('/api/reports/financial-summary?startDate=2026-06-01&endDate=2026-06-30', { token: adminToken }),
    ]);

    assert.equal(dashRes.status, 200);
    assert.equal(reportRes.status, 200);

    const dash = dashRes.data.data;
    const rep = reportRes.data.data.metrics;

    // Financial consistency with Phase 08
    assert.equal(dash.financial.grossSalesRevenue, '1000.00');
    assert.equal(dash.financial.salesDiscounts, '100.00');
    assert.equal(dash.financial.netSalesRevenue, '900.00');
    assert.equal(dash.financial.cogs, '500.00');
    assert.equal(dash.financial.grossProfit, '400.00');
    assert.equal(dash.financial.operatingExpenses, '175.00');
    assert.equal(dash.financial.netProfit, '225.00');

    assert.equal(dash.financial.netProfit, rep.netProfit);
    assert.equal(dash.financial.grossProfit, rep.grossProfit);
    assert.equal(dash.financial.cogs, rep.cogs);
    assert.equal(dash.sales.netRevenue, rep.netSalesRevenue);
    assert.equal(dash.sales.completedSalesCount, 1);
    assert.equal(dash.sales.averageSaleValue, '900.00');

    // Purchases KPI: only the 1 RECEIVED purchase (10 * 60 = 600.00)
    assert.equal(dash.purchases.receivedInvoicesCount, 1);
    assert.equal(dash.purchases.receivedPurchaseValue, '600.00');

    // Expenses KPI: only RECORDED expenses (175.00, voided 999 excluded, purchases excluded)
    assert.equal(dash.expenses.totalRecordedExpenses, '175.00');
    assert.equal(dash.expenses.recordedExpensesCount, 2);

    // Inventory KPI (point-in-time): 3 active products (book 50-10+10=50, pen 3, notebook 0 => 53 units)
    assert.equal(dash.inventory.activeProductsCount, 3);
    assert.equal(dash.inventory.totalStockUnits, 53);
    assert.equal(dash.inventory.lowStockProductsCount, 1);
    assert.equal(dash.inventory.outOfStockProductsCount, 1);
  });

  it('handles zero-sales period without division-by-zero', async () => {
    const res = await request('/api/dashboard/overview?startDate=2025-01-01&endDate=2025-01-31', {
      token: adminToken,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.sales.completedSalesCount, 0);
    assert.equal(res.data.data.sales.averageSaleValue, '0.00');
    assert.equal(res.data.data.sales.comparison.netRevenueChangePercent, null);
  });

  it('returns sales trend, top products, sales by category, inventory alerts, recent activity, and expenses by category', async () => {
    const trendRes = await request('/api/dashboard/sales-trend?startDate=2026-06-14&endDate=2026-06-16', {
      token: adminToken,
    });
    assert.equal(trendRes.status, 200);
    assert.equal(trendRes.data.data.series.length, 3);
    assert.equal(trendRes.data.data.series[1].netSalesRevenue, 900);
    assert.equal(trendRes.data.data.series[1].salesCount, 1);

    const topRes = await request('/api/dashboard/top-products?startDate=2026-06-01&endDate=2026-06-30&limit=5', {
      token: adminToken,
    });
    assert.equal(topRes.status, 200);
    assert.equal(topRes.data.data.items.length, 1);
    assert.equal(topRes.data.data.items[0].productName, 'Clean Architecture');
    assert.equal(topRes.data.data.items[0].quantitySold, 10);
    assert.equal(topRes.data.data.items[0].netRevenue, '900.00'); // proportional invoice discount applied

    const catRes = await request('/api/dashboard/sales-by-category?startDate=2026-06-01&endDate=2026-06-30', {
      token: adminToken,
    });
    assert.equal(catRes.status, 200);
    assert.equal(catRes.data.data.categories[0].categoryName, 'Books');
    assert.equal(catRes.data.data.categories[0].netRevenue, '900.00');
    assert.ok(catRes.data.data.attributionNote);

    const alertsRes = await request('/api/dashboard/inventory-alerts?type=ALL&page=1&limit=5', {
      token: adminToken,
    });
    assert.equal(alertsRes.status, 200);
    assert.equal(alertsRes.data.data.lowStock.items.length, 1);
    assert.equal(alertsRes.data.data.lowStock.items[0].sku, 'ST-DASH-02');
    assert.equal(alertsRes.data.data.outOfStock.items.length, 1);
    assert.equal(alertsRes.data.data.outOfStock.items[0].sku, 'ST-DASH-03');

    const activityRes = await request('/api/dashboard/recent-activity?type=ALL&limit=5', {
      token: adminToken,
    });
    assert.equal(activityRes.status, 200);
    assert.equal(activityRes.data.data.sales.length, 1);
    assert.equal(activityRes.data.data.purchases.length, 1);
    assert.equal(activityRes.data.data.expenses.length, 2);

    const expCatRes = await request('/api/dashboard/expenses-by-category?startDate=2026-06-01&endDate=2026-06-30', {
      token: adminToken,
    });
    assert.equal(expCatRes.status, 200);
    assert.equal(expCatRes.data.data.totalOperatingExpenses, '175.00');
  });

  it('strictly hides unauthorized financial/expense metrics from CASHIER and INVENTORY_MANAGER', async () => {
    // Cashier: allowed sales, denied financial/expenses/inventory/purchases
    const cashierOverview = await request('/api/dashboard/overview?startDate=2026-06-01&endDate=2026-06-30', {
      token: cashierToken,
    });
    assert.equal(cashierOverview.status, 200);
    assert.equal(cashierOverview.data.data.financial, null);
    assert.equal(cashierOverview.data.data.expenses, null);
    assert.equal(cashierOverview.data.data.sales.grossProfit, null);
    assert.equal(cashierOverview.data.data.sales.netRevenue, '900.00');

    const cashierTrend = await request('/api/dashboard/sales-trend?startDate=2026-06-14&endDate=2026-06-16', {
      token: cashierToken,
    });
    assert.equal(cashierTrend.status, 200);
    assert.equal(cashierTrend.data.data.series[1].grossProfit, undefined);
    assert.equal(cashierTrend.data.data.series[1].netProfit, undefined);

    const cashierExpCat = await request('/api/dashboard/expenses-by-category?startDate=2026-06-01&endDate=2026-06-30', {
      token: cashierToken,
    });
    assert.equal(cashierExpCat.status, 403);

    // Inventory Manager: allowed inventory & purchases, denied financial/expenses/sales
    const invOverview = await request('/api/dashboard/overview?startDate=2026-06-01&endDate=2026-06-30', {
      token: inventoryToken,
    });
    assert.equal(invOverview.status, 200);
    assert.equal(invOverview.data.data.financial, null);
    assert.equal(invOverview.data.data.expenses, null);
    assert.equal(invOverview.data.data.sales, null);
    assert.equal(invOverview.data.data.inventory.activeProductsCount, 3);
    assert.equal(invOverview.data.data.purchases.receivedInvoicesCount, 1);

    const invTop = await request('/api/dashboard/top-products', { token: inventoryToken });
    assert.equal(invTop.status, 403);
  });

  it('validates date ranges and enforces maximum pagination limits', async () => {
    const badRange = await request('/api/dashboard/overview?startDate=2026-07-01&endDate=2026-06-01', {
      token: adminToken,
    });
    assert.equal(badRange.status, 400);

    const badLimit = await request('/api/dashboard/top-products?limit=999', { token: adminToken });
    assert.equal(badLimit.status, 400);

    const unauth = await request('/api/dashboard/overview');
    assert.equal(unauth.status, 401);
  });
});
