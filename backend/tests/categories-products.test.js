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

describe('Phase 04 — Categories, Products & Opening Stock API', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let cashierToken;
  let invManagerToken;

  let booksMain;
  let stationeryMain;
  let programmingSub;
  let pensSub;
  let inactiveSub;
  let product1;
  let product2;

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
        username: 'admin_p4',
        passwordHash: await bcrypt.hash('AdminPass123', 10),
        roleId: adminRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier_p4',
        passwordHash: await bcrypt.hash('CashierPass123', 10),
        roleId: cashierRole.id,
      },
    });
    await prisma.user.create({
      data: {
        fullName: 'Inventory Manager',
        username: 'inv_p4',
        passwordHash: await bcrypt.hash('InvPass123', 10),
        roleId: invRole.id,
      },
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

    adminToken = await login('admin_p4', 'AdminPass123');
    cashierToken = await login('cashier_p4', 'CashierPass123');
    invManagerToken = await login('inv_p4', 'InvPass123');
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

  it('enforces authentication and permissions on category & product endpoints', async () => {
    assert.equal((await req('/api/categories')).status, 401);
    assert.equal((await req('/api/products')).status, 401);

    // Cashier lacks categories.view & products.view by default
    assert.equal((await req('/api/categories', { token: cashierToken })).status, 403);
    assert.equal((await req('/api/products', { token: cashierToken })).status, 403);
    assert.equal(
      (await req('/api/products', { method: 'POST', token: cashierToken, body: {} })).status,
      403
    );
  });

  it('creates Main Categories and Subcategories and enforces hierarchy & duplicate rules', async () => {
    // Create Main Categories
    const resBooks = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Books', description: 'All library books', sortOrder: 1 },
    });
    assert.equal(resBooks.status, 201);
    booksMain = resBooks.json.data.category;
    assert.equal(booksMain.type, 'MAIN');

    const resStat = await req('/api/categories', {
      method: 'POST',
      token: invManagerToken,
      body: { name: 'Stationery', sortOrder: 2 },
    });
    assert.equal(resStat.status, 201);
    stationeryMain = resStat.json.data.category;

    // Duplicate main category rejected
    const dupMain = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'books' },
    });
    assert.equal(dupMain.status, 409);

    // Create Subcategories
    const resProg = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Programming Books', parentId: booksMain.id },
    });
    assert.equal(resProg.status, 201);
    programmingSub = resProg.json.data.category;
    assert.equal(programmingSub.type, 'SUB');
    assert.equal(programmingSub.parentName, 'Books');

    const resPens = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Pens', parentId: stationeryMain.id },
    });
    assert.equal(resPens.status, 201);
    pensSub = resPens.json.data.category;

    // Reject Subcategory with non-existent parent
    const badParent = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Orphan', parentId: 'non-existent-id' },
    });
    assert.equal(badParent.status, 400);

    // Reject Subcategory under another Subcategory (3rd level forbidden)
    const nestedSub = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'JS Books', parentId: programmingSub.id },
    });
    assert.equal(nestedSub.status, 400);
    assert.equal(nestedSub.json.error.code, 'INVALID_CATEGORY_HIERARCHY');

    // Reject converting a Main Category into a Subcategory
    const mainToSub = await req(`/api/categories/${booksMain.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { parentId: stationeryMain.id },
    });
    assert.equal(mainToSub.status, 400);
    assert.equal(mainToSub.json.error.code, 'MAIN_TO_SUB_FORBIDDEN');

    // Reject deactivating Main Category with active subcategories
    const deactivateWithActiveSub = await req(`/api/categories/${booksMain.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactivateWithActiveSub.status, 400);
    assert.equal(deactivateWithActiveSub.json.error.code, 'CATEGORY_HAS_ACTIVE_SUBCATEGORIES');

    // Reject deleting Main Category with subcategories
    const deleteMainWithSub = await req(`/api/categories/${booksMain.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteMainWithSub.status, 400);
    assert.equal(deleteMainWithSub.json.error.code, 'CATEGORY_HAS_SUBCATEGORIES');

    // Create an inactive subcategory for product validation tests
    const resInactiveSub = await req('/api/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Archived Novels', parentId: booksMain.id, isActive: false },
    });
    assert.equal(resInactiveSub.status, 201);
    inactiveSub = resInactiveSub.json.data.category;

    // Verify tree endpoint
    const treeRes = await req('/api/categories/tree', { token: adminToken });
    assert.equal(treeRes.status, 200);
    assert.equal(treeRes.json.data.tree.length, 2);
  });

  it('creates products with Opening Stock, validates prices/SKU/barcode/category, and blocks quantity edits', async () => {
    // Reject assigning product to Main Category directly
    const prodMainCat = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Clean Code',
        sku: 'BK-001',
        categoryId: booksMain.id,
        purchasePrice: '150.00',
        sellingPrice: '220.00',
        quantity: 5,
      },
    });
    assert.equal(prodMainCat.status, 400);
    assert.equal(prodMainCat.json.error.code, 'SUBCATEGORY_REQUIRED');

    // Reject inactive subcategory
    const prodInactiveCat = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Old Novel',
        sku: 'BK-002',
        categoryId: inactiveSub.id,
        purchasePrice: '50.00',
        sellingPrice: '80.00',
        quantity: 5,
      },
    });
    assert.equal(prodInactiveCat.status, 400);
    assert.equal(prodInactiveCat.json.error.code, 'CATEGORY_INACTIVE');

    // Reject subcategory mismatch with mainCategoryId
    const prodMismatch = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Mismatch Product',
        sku: 'BK-003',
        mainCategoryId: stationeryMain.id,
        categoryId: programmingSub.id,
        purchasePrice: '50.00',
        sellingPrice: '80.00',
      },
    });
    assert.equal(prodMismatch.status, 400);
    assert.equal(prodMismatch.json.error.code, 'CATEGORY_MISMATCH');

    // Reject negative price and negative quantity
    const negPrice = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Bad Price',
        sku: 'BK-NEG',
        categoryId: programmingSub.id,
        purchasePrice: '-10',
        sellingPrice: '20',
      },
    });
    assert.equal(negPrice.status, 400);

    const negQty = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Bad Qty',
        sku: 'BK-NEGQ',
        categoryId: programmingSub.id,
        purchasePrice: '10',
        sellingPrice: '20',
        quantity: -5,
      },
    });
    assert.equal(negQty.status, 400);

    // Create valid product with Opening Stock > 0 (also allows sellingPrice < purchasePrice)
    const createP1 = await req('/api/products', {
      method: 'POST',
      token: invManagerToken,
      body: {
        name: 'Clean Architecture',
        sku: 'BK-CLEAN-01',
        barcode: '9780134494166',
        mainCategoryId: booksMain.id,
        categoryId: programmingSub.id,
        purchasePrice: '200.50',
        sellingPrice: '190.00',
        quantity: 6,
      },
    });
    assert.equal(createP1.status, 201);
    product1 = createP1.json.data.product;
    assert.equal(product1.purchasePrice, '200.50');
    assert.equal(product1.sellingPrice, '190.00');
    assert.equal(product1.minStockLevel, 10);
    assert.equal(product1.unit, 'PIECE');
    assert.equal(product1.stockStatus, 'LOW_STOCK');

    // Verify Opening Stock movement was recorded once
    const p1Details = await req(`/api/products/${product1.id}`, { token: adminToken });
    assert.equal(p1Details.status, 200);
    assert.equal(p1Details.json.data.product.openingStockMovement.type, 'OPENING_STOCK');
    assert.equal(p1Details.json.data.product.openingStockMovement.quantity, 6);
    assert.equal(p1Details.json.data.product.stockMovements.length, 1);

    // Create product with 0 opening stock -> no positive StockMovement created
    const createP2 = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Blue Gel Pen',
        sku: 'ST-PEN-01',
        categoryId: pensSub.id,
        purchasePrice: '5.25',
        sellingPrice: '10.00',
        quantity: 0,
        minStockLevel: 20,
      },
    });
    assert.equal(createP2.status, 201);
    product2 = createP2.json.data.product;
    const p2Details = await req(`/api/products/${product2.id}`, { token: adminToken });
    assert.equal(p2Details.json.data.product.openingStockMovement, null);

    // Reject duplicate SKU and duplicate Barcode
    const dupSku = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Another Book',
        sku: 'BK-CLEAN-01',
        categoryId: programmingSub.id,
        purchasePrice: '100',
        sellingPrice: '120',
      },
    });
    assert.equal(dupSku.status, 409);
    assert.equal(dupSku.json.error.code, 'DUPLICATE_SKU');

    const dupBarcode = await req('/api/products', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Another Book 2',
        sku: 'BK-CLEAN-02',
        barcode: '9780134494166',
        categoryId: programmingSub.id,
        purchasePrice: '100',
        sellingPrice: '120',
      },
    });
    assert.equal(dupBarcode.status, 409);
    assert.equal(dupBarcode.json.error.code, 'DUPLICATE_BARCODE');

    // Reject direct quantity update through PATCH /api/products/:id
    const editQtyAttempt = await req(`/api/products/${product1.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { name: 'Updated Name', quantity: 999 },
    });
    assert.equal(editQtyAttempt.status, 400);

    // Valid product update
    const editOk = await req(`/api/products/${product1.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { sellingPrice: '245.75', minStockLevel: 5 },
    });
    assert.equal(editOk.status, 200);
    assert.equal(editOk.json.data.product.sellingPrice, '245.75');
    assert.equal(editOk.json.data.product.stockStatus, 'IN_STOCK');

    // Prevent deleting subcategory that has products
    const deleteSubWithProducts = await req(`/api/categories/${programmingSub.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteSubWithProducts.status, 400);
    assert.equal(deleteSubWithProducts.json.error.code, 'CATEGORY_HAS_PRODUCTS');
  });

  it('supports server-side search, combined filters, low-stock filter, summary counts, and pagination', async () => {
    // Search by name, SKU, and barcode
    const byName = await req('/api/products?search=Architecture', { token: adminToken });
    assert.equal(byName.status, 200);
    assert.equal(byName.json.data.items.length, 1);
    assert.equal(byName.json.data.items[0].sku, 'BK-CLEAN-01');

    const bySku = await req('/api/products?search=ST-PEN-01', { token: adminToken });
    assert.equal(bySku.json.data.items.length, 1);

    const byBarcode = await req('/api/products?search=9780134494166', { token: adminToken });
    assert.equal(byBarcode.json.data.items.length, 1);

    // Filter by Main Category & Subcategory
    const byMain = await req(`/api/products?mainCategoryId=${booksMain.id}`, { token: adminToken });
    assert.equal(byMain.json.data.items.length, 1);

    const bySub = await req(`/api/products?subCategoryId=${pensSub.id}`, { token: adminToken });
    assert.equal(bySub.json.data.items.length, 1);

    // Low stock filter (product2 has qty 0 <= min 20; product1 has qty 6 > min 5)
    const lowStock = await req('/api/products?lowStock=true', { token: adminToken });
    assert.equal(lowStock.json.data.items.length, 1);
    assert.equal(lowStock.json.data.items[0].sku, 'ST-PEN-01');
    assert.equal(lowStock.json.data.summary.totalProducts, 2);
    assert.equal(lowStock.json.data.summary.lowStockProducts, 1);

    // Pagination
    const page1 = await req('/api/products?page=1&limit=1', { token: adminToken });
    assert.equal(page1.json.data.items.length, 1);
    assert.equal(page1.json.data.pagination.totalPages, 2);

    // Deactivate product2 and verify active/inactive summary counts
    const deactivate = await req(`/api/products/${product2.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactivate.status, 200);

    const afterDeactivate = await req('/api/products?isActive=false', { token: adminToken });
    assert.equal(afterDeactivate.json.data.items.length, 1);
    assert.equal(afterDeactivate.json.data.summary.activeProducts, 1);
    assert.equal(afterDeactivate.json.data.summary.inactiveProducts, 1);
    assert.equal(afterDeactivate.json.data.summary.lowStockProducts, 0);
  });
});
