import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-min-32-chars-123456';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_SECRET = 'test-refresh-secret-key-min-32-chars-654321';
process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';
process.env.FRONTEND_URL = 'http://localhost:5173';

const { setPrismaClientForTesting } = await import('../src/config/database.js');
const { seedRolesAndPermissions } = await import('../prisma/seed.js');
const { default: app } = await import('../src/app.js');
const { createInMemoryPrisma } = await import('./inMemoryPrisma.js');

describe('Phase 07 — Sales Management & Point of Sale (POS) API', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let managerToken;
  let cashierToken;
  let invManagerToken;

  let bookProduct;
  let penProduct;
  let zeroStockProduct;
  let inactiveProduct;
  let completedSale;

  before(async () => {
    prisma = createInMemoryPrisma();
    setPrismaClientForTesting(prisma);
    await seedRolesAndPermissions(prisma);

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const managerRole = await prisma.role.findUnique({ where: { name: 'MANAGER' } });
    const cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });
    const invRole = await prisma.role.findUnique({ where: { name: 'INVENTORY_MANAGER' } });

    await prisma.user.create({
      data: {
        fullName: 'Admin User',
        username: 'admin_p7',
        passwordHash: await bcrypt.hash('AdminPass123', 10),
        roleId: adminRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Manager User',
        username: 'manager_p7',
        passwordHash: await bcrypt.hash('ManagerPass123', 10),
        roleId: managerRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier_p7',
        passwordHash: await bcrypt.hash('CashierPass123', 10),
        roleId: cashierRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Inventory Manager',
        username: 'inv_p7',
        passwordHash: await bcrypt.hash('InvPass123', 10),
        roleId: invRole.id,
      },
    });

    const mainCat = await prisma.category.create({ data: { name: 'Books' } });
    const subCat = await prisma.category.create({
      data: { name: 'Programming', parentId: mainCat.id },
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const login = async (username, password) => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      return data.data.accessToken;
    };

    adminToken = await login('admin_p7', 'AdminPass123');
    managerToken = await login('manager_p7', 'ManagerPass123');
    cashierToken = await login('cashier_p7', 'CashierPass123');
    invManagerToken = await login('inv_p7', 'InvPass123');

    const createProd = async (body) => {
      const r = await req('/api/products', { method: 'POST', token: adminToken, body });
      assert.equal(r.status, 201);
      return r.json.data.product;
    };

    // Book: averageCost 12.00, sellingPrice 18.00, qty 10
    bookProduct = await createProd({
      name: 'Clean Code',
      sku: 'POS-BK-01',
      barcode: '9780132350884',
      categoryId: subCat.id,
      purchasePrice: '12.00',
      sellingPrice: '18.00',
      quantity: 10,
    });

    // Pen: averageCost 5.00, sellingPrice 10.00, qty 20
    penProduct = await createProd({
      name: 'Blue Pen',
      sku: 'POS-PN-01',
      categoryId: subCat.id,
      purchasePrice: '5.00',
      sellingPrice: '10.00',
      quantity: 20,
    });

    zeroStockProduct = await createProd({
      name: 'Out of Stock Book',
      sku: 'POS-BK-ZERO',
      categoryId: subCat.id,
      purchasePrice: '15.00',
      sellingPrice: '25.00',
      quantity: 0,
    });

    inactiveProduct = await createProd({
      name: 'Inactive Book',
      sku: 'POS-BK-INACT',
      categoryId: subCat.id,
      purchasePrice: '10.00',
      sellingPrice: '20.00',
      quantity: 5,
      isActive: false,
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  async function req(path, { method = 'GET', body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, json: await res.json() };
  }

  it('enforces POS & Sales permissions and hides COGS from unauthorized roles', async () => {
    assert.equal((await req('/api/pos/products')).status, 401);
    assert.equal((await req('/api/pos/products', { token: invManagerToken })).status, 403);
    assert.equal(
      (await req('/api/pos/checkout', { method: 'POST', token: invManagerToken, body: {} })).status,
      403
    );

    // Cashier can search POS products by name, SKU, barcode (active only, never exposes averageCost)
    const searchBarcode = await req('/api/pos/products?search=9780132350884', {
      token: cashierToken,
    });
    assert.equal(searchBarcode.status, 200);
    assert.equal(searchBarcode.json.data.items.length, 1);
    assert.equal(searchBarcode.json.data.items[0].sku, 'POS-BK-01');
    assert.equal(searchBarcode.json.data.items[0].averageCost, undefined);

    // Inactive product is excluded from POS search
    const searchInactive = await req('/api/pos/products?search=POS-BK-INACT', {
      token: cashierToken,
    });
    assert.equal(searchInactive.json.data.items.length, 0);

    // Cashier cannot apply discounts without pos.discount.apply permission
    const cashierDiscount = await req('/api/pos/checkout', {
      method: 'POST',
      token: cashierToken,
      body: {
        items: [{ productId: bookProduct.id, quantity: 1, lineDiscount: '2.00' }],
        invoiceDiscount: '0.00',
        amountReceived: '20.00',
        paymentMethod: 'CASH',
      },
    });
    assert.equal(cashierDiscount.status, 403);
    assert.equal(cashierDiscount.json.error.code, 'DISCOUNT_NOT_AUTHORIZED');
  });

  it('validates checkout rules: empty cart, zero stock, inactive product, insufficient cash, payment method, and COGS snapshot', async () => {
    // Reject empty cart, unsupported payment method, zero stock, inactive product, insufficient cash
    assert.equal(
      (
        await req('/api/pos/checkout', {
          method: 'POST',
          token: cashierToken,
          body: { items: [], amountReceived: '50.00', paymentMethod: 'CASH' },
        })
      ).status,
      400
    );

    assert.equal(
      (
        await req('/api/pos/checkout', {
          method: 'POST',
          token: cashierToken,
          body: {
            items: [{ productId: bookProduct.id, quantity: 1 }],
            amountReceived: '50.00',
            paymentMethod: 'CARD',
          },
        })
      ).status,
      400
    );

    const zeroStockRes = await req('/api/pos/checkout', {
      method: 'POST',
      token: cashierToken,
      body: {
        items: [{ productId: zeroStockProduct.id, quantity: 1 }],
        amountReceived: '50.00',
        paymentMethod: 'CASH',
      },
    });
    assert.equal(zeroStockRes.status, 400);
    assert.equal(zeroStockRes.json.error.code, 'INSUFFICIENT_STOCK');

    const inactiveRes = await req('/api/pos/checkout', {
      method: 'POST',
      token: cashierToken,
      body: {
        items: [{ productId: inactiveProduct.id, quantity: 1 }],
        amountReceived: '50.00',
        paymentMethod: 'CASH',
      },
    });
    assert.equal(inactiveRes.status, 400);
    assert.equal(inactiveRes.json.error.code, 'PRODUCT_INACTIVE');

    const shortCash = await req('/api/pos/checkout', {
      method: 'POST',
      token: cashierToken,
      body: {
        items: [{ productId: bookProduct.id, quantity: 2 }], // 2 * 18 = 36
        amountReceived: '30.00',
        paymentMethod: 'CASH',
      },
    });
    assert.equal(shortCash.status, 400);
    assert.equal(shortCash.json.error.code, 'INSUFFICIENT_CASH');

    // Manager completes valid cash sale with item & invoice discount + idempotency key
    // 5 * 18.00 = 90.00 (COGS: 5 * 12.00 = 60.00), item discount 5.00, invoice discount 5.00 -> total 80.00, cash 100.00 -> change 20.00
    const idemKey = 'pos-checkout-idem-001';
    const saleRes = await req('/api/pos/checkout', {
      method: 'POST',
      token: managerToken,
      body: {
        items: [{ productId: bookProduct.id, quantity: 5, lineDiscount: '5.00' }],
        invoiceDiscount: '5.00',
        amountReceived: '100.00',
        paymentMethod: 'CASH',
        idempotencyKey: idemKey,
      },
    });
    assert.equal(saleRes.status, 201);
    completedSale = saleRes.json.data.sale;
    assert.match(completedSale.saleNumber, /^SAL-\d{4}-00001$/);
    assert.equal(completedSale.subtotal, '90.00');
    assert.equal(completedSale.discountAmount, '10.00');
    assert.equal(completedSale.totalAmount, '80.00');
    assert.equal(completedSale.changeAmount, '20.00');
    assert.equal(completedSale.totalCost, '60.00');
    assert.equal(completedSale.items[0].unitCostSnapshot, '12.00');
    assert.equal(completedSale.items[0].lineCostTotal, '60.00');

    // Duplicate checkout with same idempotencyKey returns same sale without deducting stock again
    const dupCheckout = await req('/api/pos/checkout', {
      method: 'POST',
      token: managerToken,
      body: {
        items: [{ productId: bookProduct.id, quantity: 5, lineDiscount: '5.00' }],
        invoiceDiscount: '5.00',
        amountReceived: '100.00',
        paymentMethod: 'CASH',
        idempotencyKey: idemKey,
      },
    });
    assert.equal(dupCheckout.status, 201);
    assert.equal(dupCheckout.json.data.sale.id, completedSale.id);

    // Stock decreased exactly once: 10 -> 5, SALE movement created
    const prodAfter = await req(`/api/products/${bookProduct.id}`, { token: adminToken });
    assert.equal(prodAfter.json.data.product.quantity, 5);

    const saleMovements = await req(
      `/api/inventory/movements?productId=${bookProduct.id}&movementType=SALE`,
      { token: adminToken }
    );
    assert.equal(saleMovements.json.data.items.length, 1);
    assert.equal(saleMovements.json.data.items[0].previousQuantity, 10);
    assert.equal(saleMovements.json.data.items[0].newQuantity, 5);
    assert.equal(saleMovements.json.data.items[0].referenceType, 'SALE');
    assert.equal(saleMovements.json.data.items[0].referenceId, completedSale.id);

    // Cashier viewing sale details does NOT see COGS/cost snapshots
    const cashierDetails = await req(`/api/sales/${completedSale.id}`, { token: cashierToken });
    assert.equal(cashierDetails.status, 200);
    assert.equal(cashierDetails.json.data.sale.totalCost, undefined);
    assert.equal(cashierDetails.json.data.sale.items[0].unitCostSnapshot, undefined);

    // Receipt endpoint works and never exposes costs
    const receiptRes = await req(`/api/sales/${completedSale.id}/receipt`, { token: cashierToken });
    assert.equal(receiptRes.status, 200);
    assert.equal(receiptRes.json.data.receipt.totalCost, undefined);
  });

  it('supports authorized sale cancellation with stock restoration and prevents double cancellation', async () => {
    // Cashier cannot cancel sales (403)
    const cashierCancel = await req(`/api/sales/${completedSale.id}/cancel`, {
      method: 'POST',
      token: cashierToken,
      body: { cancellationReason: 'Customer changed mind' },
    });
    assert.equal(cashierCancel.status, 403);

    // Empty cancellation reason rejected (400)
    const noReason = await req(`/api/sales/${completedSale.id}/cancel`, {
      method: 'POST',
      token: managerToken,
      body: { cancellationReason: '' },
    });
    assert.equal(noReason.status, 400);

    // Valid cancellation by manager restores stock (5 -> 10) and creates SALE_RETURN movement
    const cancelOk = await req(`/api/sales/${completedSale.id}/cancel`, {
      method: 'POST',
      token: managerToken,
      body: { cancellationReason: 'Customer returned unopened books immediately' },
    });
    assert.equal(cancelOk.status, 200);
    assert.equal(cancelOk.json.data.sale.status, 'CANCELLED');
    assert.equal(cancelOk.json.data.sale.items[0].unitCostSnapshot, '12.00'); // Historical cost unchanged!

    const prodRestored = await req(`/api/products/${bookProduct.id}`, { token: adminToken });
    assert.equal(prodRestored.json.data.product.quantity, 10);

    const returnMovements = await req(
      `/api/inventory/movements?productId=${bookProduct.id}&movementType=SALE_RETURN`,
      { token: adminToken }
    );
    assert.equal(returnMovements.json.data.items.length, 1);
    assert.equal(returnMovements.json.data.items[0].referenceType, 'SALE_CANCELLATION');

    // Original SALE movement remains immutable
    const origSaleMov = await req(
      `/api/inventory/movements?productId=${bookProduct.id}&movementType=SALE`,
      { token: adminToken }
    );
    assert.equal(origSaleMov.json.data.items.length, 1);

    // Double cancellation rejected
    const cancelAgain = await req(`/api/sales/${completedSale.id}/cancel`, {
      method: 'POST',
      token: managerToken,
      body: { cancellationReason: 'Duplicate attempt' },
    });
    assert.equal(cancelAgain.status, 400);
    assert.equal(cancelAgain.json.error.code, 'SALE_ALREADY_CANCELLED');
  });

  it('prevents negative stock under concurrent cashiers selling the same product and computes accurate sales summary', async () => {
    // bookProduct currently has qty 10. Fire 5 simultaneous checkouts of 3 each (total 15 > 10).
    // Exactly 3 must succeed (10 -> 7 -> 4 -> 1) and 2 must fail with INSUFFICIENT_STOCK!
    const concurrentCheckouts = Array.from({ length: 5 }, () =>
      req('/api/pos/checkout', {
        method: 'POST',
        token: cashierToken,
        body: {
          items: [{ productId: bookProduct.id, quantity: 3 }],
          amountReceived: '60.00',
          paymentMethod: 'CASH',
        },
      })
    );

    const results = await Promise.all(concurrentCheckouts);
    const succeeded = results.filter((r) => r.status === 201);
    const failed = results.filter(
      (r) => r.status === 400 && r.json.error?.code === 'INSUFFICIENT_STOCK'
    );

    assert.equal(succeeded.length, 3, 'Exactly 3 concurrent sales of 3 should succeed from qty 10');
    assert.equal(failed.length, 2, 'Remaining 2 concurrent sales must fail safely');

    const prodCheck = await req(`/api/products/${bookProduct.id}`, { token: adminToken });
    assert.equal(prodCheck.json.data.product.quantity, 1);

    // Verify Sales Summary: 3 completed sales (3 * 54.00 = 162.00, avg = 54.00) and 1 cancelled sale
    const summaryRes = await req('/api/sales/summary', { token: cashierToken });
    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.json.data.completedSalesCount, 3);
    assert.equal(summaryRes.json.data.completedSalesRevenue, '162.00');
    assert.equal(summaryRes.json.data.averageSaleValue, '54.00');
    assert.equal(summaryRes.json.data.cancelledSalesCount, 1);
  });
});
