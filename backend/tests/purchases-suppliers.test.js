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

describe('Phase 06 — Suppliers & Purchase Management API', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let cashierToken;
  let invManagerToken;

  let supplier1;
  let supplier2;
  let prodA;
  let prodB;
  let draftPurchase;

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
        username: 'admin_p6',
        passwordHash: await bcrypt.hash('AdminPass123', 10),
        roleId: adminRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier_p6',
        passwordHash: await bcrypt.hash('CashierPass123', 10),
        roleId: cashierRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Inventory Manager',
        username: 'inv_p6',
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

    adminToken = await login('admin_p6', 'AdminPass123');
    cashierToken = await login('cashier_p6', 'CashierPass123');
    invManagerToken = await login('inv_p6', 'InvPass123');

    // Product A: qty 20, averageCost 10.00 (matches Section 10 weighted average example!)
    const rA = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Clean Code',
        sku: 'PUR-BK-01',
        categoryId: subCat.id,
        purchasePrice: '10.00',
        sellingPrice: '25.00',
        quantity: 20,
      },
    });
    assert.equal(rA.status, 201);
    prodA = rA.json.data.product;
    assert.equal(prodA.averageCost, '10.00');

    // Product B: qty 0, averageCost null -> becomes received unitCost on first receipt
    const rB = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Design Patterns',
        sku: 'PUR-BK-02',
        categoryId: subCat.id,
        purchasePrice: '30.00',
        sellingPrice: '50.00',
        quantity: 0,
      },
    });
    assert.equal(rB.status, 201);
    prodB = rB.json.data.product;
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

  it('enforces authorization on supplier and purchase endpoints', async () => {
    assert.equal((await req('/api/suppliers')).status, 401);
    assert.equal((await req('/api/purchases')).status, 401);

    assert.equal((await req('/api/suppliers', { token: cashierToken })).status, 403);
    assert.equal((await req('/api/purchases', { token: cashierToken })).status, 403);
    assert.equal(
      (await req('/api/purchases', { method: 'POST', token: cashierToken, body: {} })).status,
      403
    );
  });

  it('manages suppliers: auto code, validation, duplicate rejection, status, and safe delete', async () => {
    // Reject missing name & invalid email
    assert.equal(
      (await req('/api/suppliers', { method: 'POST', token: adminToken, body: { name: '' } })).status,
      400
    );
    assert.equal(
      (
        await req('/api/suppliers', {
          method: 'POST',
          token: adminToken,
          body: { name: 'Bad Email Sup', email: 'not-an-email' },
        })
      ).status,
      400
    );

    // Create Supplier 1 & Supplier 2 with auto-generated sequential codes
    const s1 = await req('/api/suppliers', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Al-Shorouk Publishers',
        contactPerson: 'Ahmed Hassan',
        phone: '+201001112233',
        email: 'sales@shorouk.example',
      },
    });
    assert.equal(s1.status, 201);
    supplier1 = s1.json.data.supplier;
    assert.equal(supplier1.supplierCode, 'SUP-00001');

    const s2 = await req('/api/suppliers', {
      method: 'POST',
      token: invManagerToken,
      body: { name: 'Nahdet Misr Distribution' },
    });
    assert.equal(s2.status, 201);
    supplier2 = s2.json.data.supplier;
    assert.equal(supplier2.supplierCode, 'SUP-00002');

    // Reject duplicate supplier name
    const dupSup = await req('/api/suppliers', {
      method: 'POST',
      token: adminToken,
      body: { name: 'al-shorouk publishers' },
    });
    assert.equal(dupSup.status, 409);

    // Update & deactivate supplier2
    const upd = await req(`/api/suppliers/${supplier2.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { phone: '+201223334455' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.data.supplier.phone, '+201223334455');

    const deact = await req(`/api/suppliers/${supplier2.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deact.status, 200);
    assert.equal(deact.json.data.supplier.isActive, false);

    // Reject creating purchase with inactive supplier
    const inactiveSupPur = await req('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier2.id,
        purchaseDate: '2026-12-07',
        items: [{ productId: prodA.id, quantity: 5, unitCost: '10.00' }],
      },
    });
    assert.equal(inactiveSupPur.status, 400);
    assert.equal(inactiveSupPur.json.error.code, 'SUPPLIER_INACTIVE');
  });

  it('creates/edits/cancels draft purchases, validates totals & duplicates, and prevents inventory changes on drafts', async () => {
    // Reject invalid decimal quantity, negative cost, and discount > subtotal
    assert.equal(
      (
        await req('/api/purchases', {
          method: 'POST',
          token: adminToken,
          body: {
            supplierId: supplier1.id,
            purchaseDate: '2026-12-07',
            items: [{ productId: prodA.id, quantity: 2.5, unitCost: '10.00' }],
          },
        })
      ).status,
      400
    );

    assert.equal(
      (
        await req('/api/purchases', {
          method: 'POST',
          token: adminToken,
          body: {
            supplierId: supplier1.id,
            purchaseDate: '2026-12-07',
            items: [{ productId: prodA.id, quantity: 2, unitCost: '-5.00' }],
          },
        })
      ).status,
      400
    );

    assert.equal(
      (
        await req('/api/purchases', {
          method: 'POST',
          token: adminToken,
          body: {
            supplierId: supplier1.id,
            purchaseDate: '2026-12-07',
            discountAmount: '500.00',
            items: [{ productId: prodA.id, quantity: 2, unitCost: '10.00' }],
          },
        })
      ).status,
      400
    );

    // Create Draft Purchase with 2 products (prodA: 10 * 16.00 = 160.00, prodB: 5 * 40.00 - 10.00 = 190.00; invoice discount 20.00 -> total 330.00)
    const createRes = await req('/api/purchases', {
      method: 'POST',
      token: invManagerToken,
      body: {
        supplierId: supplier1.id,
        supplierInvoiceNumber: 'EXT-INV-9001',
        purchaseDate: '2026-12-07',
        discountAmount: '20.00',
        notes: 'Winter restock order',
        items: [
          { productId: prodA.id, quantity: 10, unitCost: '16.00', lineDiscount: '0.00' },
          { productId: prodB.id, quantity: 5, unitCost: '40.00', lineDiscount: '10.00' },
        ],
      },
    });
    assert.equal(createRes.status, 201);
    draftPurchase = createRes.json.data.purchase;
    assert.equal(draftPurchase.status, 'DRAFT');
    assert.match(draftPurchase.purchaseNumber, /^PUR-\d{4}-00001$/);
    assert.equal(draftPurchase.subtotal, '350.00');
    assert.equal(draftPurchase.discountAmount, '20.00');
    assert.equal(draftPurchase.totalAmount, '330.00');

    // Draft must NOT change inventory!
    const pABefore = await req(`/api/products/${prodA.id}`, { token: adminToken });
    assert.equal(pABefore.json.data.product.quantity, 20);

    // Reject duplicate supplierInvoiceNumber for same supplier
    const dupInv = await req('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier1.id,
        supplierInvoiceNumber: 'EXT-INV-9001',
        purchaseDate: '2026-12-07',
        items: [{ productId: prodA.id, quantity: 1, unitCost: '10.00' }],
      },
    });
    assert.equal(dupInv.status, 409);
    assert.equal(dupInv.json.error.code, 'DUPLICATE_SUPPLIER_INVOICE_NUMBER');

    // Edit draft purchase notes
    const editRes = await req(`/api/purchases/${draftPurchase.id}`, {
      method: 'PATCH',
      token: invManagerToken,
      body: { notes: 'Updated winter restock' },
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.json.data.purchase.notes, 'Updated winter restock');

    // Prevent deleting supplier1 because purchase history exists
    const delSup = await req(`/api/suppliers/${supplier1.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delSup.status, 400);
    assert.equal(delSup.json.error.code, 'SUPPLIER_HAS_PURCHASES');

    // Create a second draft and cancel it -> cannot be received after cancel
    const draft2 = await req('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier1.id,
        purchaseDate: '2026-12-07',
        items: [{ productId: prodA.id, quantity: 3, unitCost: '12.00' }],
      },
    });
    const cancelRes = await req(`/api/purchases/${draft2.json.data.purchase.id}/cancel`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.json.data.purchase.status, 'CANCELLED');

    const receiveCancelled = await req(`/api/purchases/${draft2.json.data.purchase.id}/receive`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(receiveCancelled.status, 400);
    assert.equal(receiveCancelled.json.error.code, 'PURCHASE_CANCELLED');
  });

  it('receives purchase atomically via Inventory Service, computes weighted average cost, blocks double/concurrent receive, and rolls back on failure', async () => {
    // Concurrent receiving attempts on draftPurchase: fire 4 simultaneous POST /receive!
    // Exactly 1 must succeed (200) and 3 must fail (409 PURCHASE_ALREADY_RECEIVED)!
    const concurrentReceives = Array.from({ length: 4 }, () =>
      req(`/api/purchases/${draftPurchase.id}/receive`, {
        method: 'POST',
        token: invManagerToken,
      })
    );
    const results = await Promise.all(concurrentReceives);
    const succeeded = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);

    assert.equal(succeeded.length, 1, 'Exactly 1 concurrent receive must succeed');
    assert.equal(conflicts.length, 3, 'All other concurrent receives must be rejected');

    // Verify Product A: previous 20 @ 10.00 + received 10 @ 16.00 -> qty 30, averageCost = (200+160)/30 = 12.00!
    const pAAfter = await req(`/api/products/${prodA.id}`, { token: adminToken });
    assert.equal(pAAfter.json.data.product.quantity, 30);
    assert.equal(pAAfter.json.data.product.averageCost, '12.00');
    assert.equal(pAAfter.json.data.product.purchasePrice, '16.00');

    // Verify Product B: previous 0 + received 5 @ 40.00 -> qty 5, averageCost = 40.00!
    const pBAfter = await req(`/api/products/${prodB.id}`, { token: adminToken });
    assert.equal(pBAfter.json.data.product.quantity, 5);
    assert.equal(pBAfter.json.data.product.averageCost, '40.00');

    // Verify PURCHASE_RECEIVED StockMovement records reference the purchase
    const movements = await req(
      `/api/inventory/movements?productId=${prodA.id}&movementType=PURCHASE_RECEIVED`,
      { token: adminToken }
    );
    assert.equal(movements.status, 200);
    assert.equal(movements.json.data.items.length, 1);
    assert.equal(movements.json.data.items[0].previousQuantity, 20);
    assert.equal(movements.json.data.items[0].newQuantity, 30);
    assert.equal(movements.json.data.items[0].referenceType, 'PURCHASE');
    assert.equal(movements.json.data.items[0].referenceId, draftPurchase.id);

    // Prevent editing or cancelling a RECEIVED purchase
    const editReceived = await req(`/api/purchases/${draftPurchase.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { notes: 'Should fail' },
    });
    assert.equal(editReceived.status, 400);

    const cancelReceived = await req(`/api/purchases/${draftPurchase.id}/cancel`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(cancelReceived.status, 400);
    assert.equal(cancelReceived.json.error.code, 'CANNOT_CANCEL_RECEIVED_PURCHASE');

    // Verify Supplier details summary reflects the received purchase
    const supDetails = await req(`/api/suppliers/${supplier1.id}`, { token: adminToken });
    assert.equal(supDetails.status, 200);
    assert.equal(supDetails.json.data.supplier.summary.receivedPurchases, 1);
    assert.equal(supDetails.json.data.supplier.summary.totalReceivedValue, '330.00');

    // Transaction rollback test: create draft with prodA & prodB, deactivate prodB before receiving ->
    // receiving must fail AND prodA's stock must NOT increase!
    const rollbackDraft = await req('/api/purchases', {
      method: 'POST',
      token: adminToken,
      body: {
        supplierId: supplier1.id,
        purchaseDate: '2026-12-07',
        items: [
          { productId: prodA.id, quantity: 5, unitCost: '15.00' },
          { productId: prodB.id, quantity: 2, unitCost: '40.00' },
        ],
      },
    });
    await req(`/api/products/${prodB.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });

    const failReceive = await req(`/api/purchases/${rollbackDraft.json.data.purchase.id}/receive`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(failReceive.status, 400);
    assert.equal(failReceive.json.error.code, 'PRODUCT_INACTIVE');

    // Confirm prodA stayed at 30 and draft stayed DRAFT
    const pACheck = await req(`/api/products/${prodA.id}`, { token: adminToken });
    assert.equal(pACheck.json.data.product.quantity, 30);
    const draftCheck = await req(`/api/purchases/${rollbackDraft.json.data.purchase.id}`, {
      token: adminToken,
    });
    assert.equal(draftCheck.json.data.purchase.status, 'DRAFT');
  });
});
