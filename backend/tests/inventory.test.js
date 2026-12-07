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

describe('Phase 05 — Inventory Management, Adjustments, Movements & Concurrency', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let cashierToken;
  let invManagerToken;
  let subCategory;
  let activeProduct;
  let zeroProduct;
  let inactiveProduct;

  before(async () => {
    prisma = createInMemoryPrisma();
    setPrismaClientForTesting(prisma);
    await seedRolesAndPermissions(prisma);

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });
    const invRole = await prisma.role.findUnique({ where: { name: 'INVENTORY_MANAGER' } });

    await prisma.user.create({
      data: {
        fullName: 'Admin User',
        username: 'admin_p5',
        passwordHash: await bcrypt.hash('AdminPass123', 10),
        roleId: adminRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier_p5',
        passwordHash: await bcrypt.hash('CashierPass123', 10),
        roleId: cashierRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Inventory Manager',
        username: 'inv_p5',
        passwordHash: await bcrypt.hash('InvPass123', 10),
        roleId: invRole.id,
      },
    });

    const mainCat = await prisma.category.create({ data: { name: 'Books' } });
    subCategory = await prisma.category.create({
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

    adminToken = await login('admin_p5', 'AdminPass123');
    cashierToken = await login('cashier_p5', 'CashierPass123');
    invManagerToken = await login('inv_p5', 'InvPass123');

    // Create 3 products via API so Opening Stock integration is exercised
    const createProd = async (body) => {
      const r = await req('/api/products', { method: 'POST', token: adminToken, body });
      assert.equal(r.status, 201);
      return r.json.data.product;
    };

    activeProduct = await createProd({
      name: 'Clean Code',
      sku: 'INV-BK-01',
      categoryId: subCategory.id,
      purchasePrice: '150.00',
      sellingPrice: '220.00',
      quantity: 12,
      minStockLevel: 10,
    });

    zeroProduct = await createProd({
      name: 'Algorithms Book',
      sku: 'INV-BK-02',
      categoryId: subCategory.id,
      purchasePrice: '180.00',
      sellingPrice: '260.00',
      quantity: 0,
      minStockLevel: 5,
    });

    inactiveProduct = await createProd({
      name: 'Discontinued Book',
      sku: 'INV-BK-03',
      categoryId: subCategory.id,
      purchasePrice: '50.00',
      sellingPrice: '80.00',
      quantity: 3,
      minStockLevel: 10,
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

  it('enforces authentication and permissions on inventory endpoints', async () => {
    assert.equal((await req('/api/inventory/overview')).status, 401);
    assert.equal((await req('/api/inventory/overview', { token: cashierToken })).status, 403);
    assert.equal(
      (
        await req('/api/inventory/adjustments', {
          method: 'POST',
          token: cashierToken,
          body: {
            productId: activeProduct.id,
            adjustmentType: 'INCREASE',
            quantity: 2,
            reason: 'FOUND',
          },
        })
      ).status,
      403
    );
  });

  it('calculates inventory overview and stock statuses accurately (excluding inactive products)', async () => {
    const ov = await req('/api/inventory/overview', { token: invManagerToken });
    assert.equal(ov.status, 200);
    assert.equal(ov.json.data.totalActiveProducts, 2);
    assert.equal(ov.json.data.totalStockUnits, 12);
    assert.equal(ov.json.data.lowStockProducts, 0);
    assert.equal(ov.json.data.outOfStockProducts, 1);

    // Verify inactive product shows INACTIVE stockStatus
    const invProds = await req('/api/inventory/products?stockStatus=INACTIVE', {
      token: adminToken,
    });
    assert.equal(invProds.status, 200);
    assert.equal(invProds.json.data.items.length, 1);
    assert.equal(invProds.json.data.items[0].sku, 'INV-BK-03');
    assert.equal(invProds.json.data.items[0].stockStatus, 'INACTIVE');
  });

  it('validates stock adjustments: increase, decrease, insufficient stock, inactive product, idempotency, and reversal', async () => {
    // Reject zero/negative quantity and invalid reason
    assert.equal(
      (
        await req('/api/inventory/adjustments', {
          method: 'POST',
          token: invManagerToken,
          body: {
            productId: activeProduct.id,
            adjustmentType: 'INCREASE',
            quantity: 0,
            reason: 'FOUND',
          },
        })
      ).status,
      400
    );

    assert.equal(
      (
        await req('/api/inventory/adjustments', {
          method: 'POST',
          token: invManagerToken,
          body: {
            productId: activeProduct.id,
            adjustmentType: 'INCREASE',
            quantity: 5,
            reason: 'INVALID_REASON',
          },
        })
      ).status,
      400
    );

    // Reject inactive product adjustment
    const inactiveAdj = await req('/api/inventory/adjustments', {
      method: 'POST',
      token: adminToken,
      body: {
        productId: inactiveProduct.id,
        adjustmentType: 'INCREASE',
        quantity: 2,
        reason: 'FOUND',
      },
    });
    assert.equal(inactiveAdj.status, 400);
    assert.equal(inactiveAdj.json.error.code, 'PRODUCT_INACTIVE');

    // Valid Increase with idempotency key (12 -> 17)
    const idemKey = 'idem-increase-test-001';
    const inc1 = await req('/api/inventory/adjustments', {
      method: 'POST',
      token: invManagerToken,
      body: {
        productId: activeProduct.id,
        adjustmentType: 'INCREASE',
        quantity: 5,
        reason: 'FOUND',
        notes: 'Found 5 copies on back shelf',
        idempotencyKey: idemKey,
      },
    });
    assert.equal(inc1.status, 201);
    assert.equal(inc1.json.data.adjustment.previousQuantity, 12);
    assert.equal(inc1.json.data.adjustment.newQuantity, 17);

    // Replaying same idempotencyKey returns existing adjustment without duplicating movement
    const incDup = await req('/api/inventory/adjustments', {
      method: 'POST',
      token: invManagerToken,
      body: {
        productId: activeProduct.id,
        adjustmentType: 'INCREASE',
        quantity: 5,
        reason: 'FOUND',
        idempotencyKey: idemKey,
      },
    });
    assert.equal(incDup.status, 201);
    assert.equal(incDup.json.data.adjustment.id, inc1.json.data.adjustment.id);
    assert.equal(incDup.json.data.adjustment.newQuantity, 17);

    // Reject decrease exceeding available balance (17)
    const overDec = await req('/api/inventory/adjustments', {
      method: 'POST',
      token: invManagerToken,
      body: {
        productId: activeProduct.id,
        adjustmentType: 'DECREASE',
        quantity: 50,
        reason: 'DAMAGED',
      },
    });
    assert.equal(overDec.status, 400);
    assert.equal(overDec.json.error.code, 'INSUFFICIENT_STOCK');

    // Valid decrease (17 -> 10, now LOW_STOCK because 10 <= minStockLevel 10)
    const dec = await req('/api/inventory/adjustments', {
      method: 'POST',
      token: invManagerToken,
      body: {
        productId: activeProduct.id,
        adjustmentType: 'DECREASE',
        quantity: 7,
        reason: 'DAMAGED',
        notes: 'Water damaged copies',
      },
    });
    assert.equal(dec.status, 201);
    assert.equal(dec.json.data.adjustment.previousQuantity, 17);
    assert.equal(dec.json.data.adjustment.newQuantity, 10);

    // Verify overview now shows 1 lowStockProduct and 1 outOfStockProduct
    const ov2 = await req('/api/inventory/overview', { token: adminToken });
    assert.equal(ov2.json.data.lowStockProducts, 1);
    assert.equal(ov2.json.data.outOfStockProducts, 1);

    // Reversal creates compensating movement without deleting original (10 -> 17)
    const rev = await req(`/api/inventory/adjustments/${dec.json.data.adjustment.id}/reverse`, {
      method: 'POST',
      token: adminToken,
      body: { notes: 'Marked damaged by mistake' },
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.json.data.adjustment.adjustmentType, 'INCREASE');
    assert.equal(rev.json.data.adjustment.previousQuantity, 10);
    assert.equal(rev.json.data.adjustment.newQuantity, 17);

    // Second reversal of same adjustment is rejected
    const revAgain = await req(`/api/inventory/adjustments/${dec.json.data.adjustment.id}/reverse`, {
      method: 'POST',
      token: adminToken,
      body: {},
    });
    assert.equal(revAgain.status, 400);
    assert.equal(revAgain.json.error.code, 'ADJUSTMENT_ALREADY_REVERSED');

    // Verify movement history search, filters, and read-only immutability
    const movements = await req(
      `/api/inventory/movements?productId=${activeProduct.id}&movementType=DAMAGED`,
      { token: adminToken }
    );
    assert.equal(movements.status, 200);
    assert.equal(movements.json.data.items.length, 1);
    assert.equal(movements.json.data.items[0].direction, 'OUT');
  });

  it('handles concurrent simultaneous stock operations safely without lost updates or negative stock', async () => {
    // Current activeProduct balance is 17. Fire 6 simultaneous decreases of 4 each (total 24 > 17).
    // Exactly 4 should succeed (17 -> 13 -> 9 -> 5 -> 1) and 2 must fail with INSUFFICIENT_STOCK!
    const concurrentOps = Array.from({ length: 6 }, (_, i) =>
      req('/api/inventory/adjustments', {
        method: 'POST',
        token: adminToken,
        body: {
          productId: activeProduct.id,
          adjustmentType: 'DECREASE',
          quantity: 4,
          reason: 'PHYSICAL_COUNT',
          notes: `Concurrent op ${i + 1}`,
        },
      })
    );

    const results = await Promise.all(concurrentOps);
    const succeeded = results.filter((r) => r.status === 201);
    const rejected = results.filter(
      (r) => r.status === 400 && r.json.error?.code === 'INSUFFICIENT_STOCK'
    );

    assert.equal(succeeded.length, 4, 'Exactly 4 concurrent decreases of 4 should succeed from 17');
    assert.equal(rejected.length, 2, 'Remaining 2 concurrent decreases must fail safely');

    const finalProds = await req(`/api/inventory/products?search=INV-BK-01`, { token: adminToken });
    assert.equal(finalProds.json.data.items[0].quantity, 1, 'Final balance must be exactly 1 (never negative)');
  });
});
