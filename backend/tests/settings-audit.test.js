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
const { seedRolesAndPermissions } = await import('../prisma/seed.js');
const { seedDefaultSettings } = await import('../src/modules/settings/settings.service.js');
const { recordAuditLog } = await import('../src/utils/auditLogger.js');
const { default: app } = await import('../src/app.js');
const { createInMemoryPrisma } = await import('./inMemoryPrisma.js');

let server;
let baseUrl;
let mockPrisma;
let adminToken;
let managerToken;
let cashierToken;
let inventoryToken;
let adminUser;
let cashierUser;
let subCatId;

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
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
  assert.equal(res.status, 200);
  return res.data.data.accessToken;
}

describe('Phase 10 — System Settings, Audit Logs & Administration API', () => {
  before(async () => {
    mockPrisma = createInMemoryPrisma();
    setPrismaClientForTesting(mockPrisma);

    await seedRolesAndPermissions(mockPrisma);
    await seedDefaultSettings(mockPrisma);

    const adminRole = await mockPrisma.role.findUnique({ where: { name: 'ADMIN' } });
    const managerRole = await mockPrisma.role.findUnique({ where: { name: 'MANAGER' } });
    const cashierRole = await mockPrisma.role.findUnique({ where: { name: 'CASHIER' } });
    const invRole = await mockPrisma.role.findUnique({ where: { name: 'INVENTORY_MANAGER' } });
    const pwHash = await bcrypt.hash('TestPass123', 4);

    adminUser = await mockPrisma.user.create({
      data: {
        fullName: 'Admin User',
        username: 'admin',
        email: 'admin@gabal.local',
        passwordHash: pwHash,
        roleId: adminRole.id,
        isActive: true,
      },
    });
    await mockPrisma.user.create({
      data: {
        fullName: 'Manager User',
        username: 'manager',
        email: 'manager@gabal.local',
        passwordHash: pwHash,
        roleId: managerRole.id,
        isActive: true,
      },
    });
    cashierUser = await mockPrisma.user.create({
      data: {
        fullName: 'Cashier User',
        username: 'cashier',
        email: 'cashier@gabal.local',
        passwordHash: pwHash,
        roleId: cashierRole.id,
        isActive: true,
      },
    });
    await mockPrisma.user.create({
      data: {
        fullName: 'Inventory User',
        username: 'invuser',
        email: 'inv@gabal.local',
        passwordHash: pwHash,
        roleId: invRole.id,
        isActive: true,
      },
    });

    const mainCat = await mockPrisma.category.create({ data: { name: 'Books', sortOrder: 1 } });
    const subCat = await mockPrisma.category.create({
      data: { name: 'Fiction', parentId: mainCat.id, sortOrder: 1 },
    });
    subCatId = subCat.id;

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    adminToken = await loginAs('admin', 'TestPass123');
    managerToken = await loginAs('manager', 'TestPass123');
    cashierToken = await loginAs('cashier', 'TestPass123');
    inventoryToken = await loginAs('invuser', 'TestPass123');
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  describe('1. System Settings & Fixed EGP Currency', () => {
    it('retrieves settings for authorized admin with fixed EGP currency and blocks unauthorized cashier', async () => {
      const adminRes = await request('/api/settings', { token: adminToken });
      assert.equal(adminRes.status, 200);
      assert.equal(adminRes.data.data.fixed.currency.code, 'EGP');
      assert.equal(adminRes.data.data.fixed.currency.editable, false);
      assert.equal(adminRes.data.data.settings.general['library.nameEn'], 'Gabal Library');
      assert.equal(adminRes.data.data.settings.inventory['inventory.defaultMinStockLevel'], 10);

      // Cashier denied settings
      const cashierRes = await request('/api/settings', { token: cashierToken });
      assert.equal(cashierRes.status, 403);

      // No currency modification category exists
      const currRes = await request('/api/settings/currency', {
        method: 'PUT',
        token: adminToken,
        body: { currency: 'USD' },
      });
      assert.equal(currRes.status, 404);
    });

    it('validates timezone & minimum stock default, creates audit log on success, and does not log on failure', async () => {
      // Invalid timezone rejected
      const badTz = await request('/api/settings/localization', {
        method: 'PUT',
        token: adminToken,
        body: {
          'localization.defaultLanguage': 'ar',
          'localization.timezone': 'Invalid/Nowhere',
          'localization.dateFormat': 'YYYY-MM-DD',
          'localization.timeFormat': '12h',
          'localization.firstDayOfWeek': 'saturday',
          'localization.numberFormat': 'standard',
        },
      });
      assert.equal(badTz.status, 400);

      // Invalid minStockLevel (negative and decimal) rejected
      const negMin = await request('/api/settings/inventory', {
        method: 'PUT',
        token: adminToken,
        body: { 'inventory.defaultMinStockLevel': -5 },
      });
      assert.equal(negMin.status, 400);

      const decMin = await request('/api/settings/inventory', {
        method: 'PUT',
        token: adminToken,
        body: { 'inventory.defaultMinStockLevel': 4.5 },
      });
      assert.equal(decMin.status, 400);

      // Failed updates must NOT have created any SETTINGS_UPDATED audit log
      const logsBefore = await request('/api/audit-logs?action=SETTINGS_UPDATED', {
        token: adminToken,
      });
      assert.equal(logsBefore.data.data.logs.length, 0);

      // Create an existing product with explicit minStockLevel = 5
      const existingProd = await request('/api/products', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'Existing Book',
          sku: 'BK-EXIST-01',
          categoryId: subCatId,
          purchasePrice: '50.00',
          sellingPrice: '100.00',
          quantity: 5,
          minStockLevel: 5,
        },
      });
      assert.equal(existingProd.status, 201);

      // Update default minimum stock level to 25 (INVENTORY_MANAGER has settings.inventory.update!)
      const updInv = await request('/api/settings/inventory', {
        method: 'PUT',
        token: inventoryToken,
        body: { 'inventory.defaultMinStockLevel': 25 },
      });
      assert.equal(updInv.status, 200);
      assert.equal(updInv.data.data.values['inventory.defaultMinStockLevel'], 25);

      // Existing product's minStockLevel must remain 5 (not overwritten)
      const checkExisting = await request(`/api/products/${existingProd.data.data.product.id}`, {
        token: adminToken,
      });
      assert.equal(checkExisting.data.data.product.minStockLevel, 5);

      // Newly created product without explicit minStockLevel inherits default 25
      const newProd = await request('/api/products', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'New Default Book',
          sku: 'BK-NEW-25',
          categoryId: subCatId,
          purchasePrice: '50.00',
          sellingPrice: '100.00',
          quantity: 0,
        },
      });
      assert.equal(newProd.status, 201);
      assert.equal(newProd.data.data.product.minStockLevel, 25);

      // Unauthorized update by inventory manager on general settings is blocked (403)
      const forbidGen = await request('/api/settings/general', {
        method: 'PUT',
        token: inventoryToken,
        body: {
          'library.nameAr': 'اختبار',
          'library.nameEn': 'Test',
        },
      });
      assert.equal(forbidGen.status, 403);

      // SETTINGS_UPDATED audit log was recorded for the valid update
      const logsAfter = await request('/api/audit-logs?action=SETTINGS_UPDATED', {
        token: adminToken,
      });
      assert.equal(logsAfter.data.data.logs.length, 1);
      assert.equal(logsAfter.data.data.logs[0].entityId, 'inventory');
    });
  });

  describe('2. Audit Logs Immutability, Filtering, Masking & CSV Export', () => {
    it('masks sensitive metadata, enforces immutability, filters & paginates, and exports formula-safe CSV', async () => {
      // Write a test audit log containing sensitive fields + CSV formula injection payload
      await recordAuditLog({
        userId: adminUser.id,
        action: 'TEST_SENSITIVE_CHECK',
        entityType: 'SystemSetting',
        entityId: 'sec-test',
        description: '=CMD("evil")',
        metadata: {
          password: 'super-secret-password',
          refreshToken: 'tok-12345',
          safeField: 'ok',
        },
      });

      const listRes = await request(
        '/api/audit-logs?action=TEST_SENSITIVE_CHECK&page=1&limit=10',
        { token: adminToken }
      );
      assert.equal(listRes.status, 200);
      assert.equal(listRes.data.data.logs.length, 1);
      const log = listRes.data.data.logs[0];
      assert.equal(log.metadata.password, '[REDACTED]');
      assert.equal(log.metadata.refreshToken, '[REDACTED]');
      assert.equal(log.metadata.safeField, 'ok');

      // Details endpoint
      const detailRes = await request(`/api/audit-logs/${log.id}`, { token: managerToken });
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.data.data.log.metadata.password, '[REDACTED]');

      // Immutability: PUT/PATCH/DELETE on audit logs are not exposed (404)
      const delRes = await request(`/api/audit-logs/${log.id}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(delRes.status, 404);

      const patchRes = await request(`/api/audit-logs/${log.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: { description: 'tampered' },
      });
      assert.equal(patchRes.status, 404);

      // Cashier denied audit logs & export
      const cashierAudit = await request('/api/audit-logs', { token: cashierToken });
      assert.equal(cashierAudit.status, 403);

      // Manager denied CSV export (does not have audit_logs.export)
      const managerExport = await request('/api/audit-logs/export', { token: managerToken });
      assert.equal(managerExport.status, 403);

      // Admin CSV export succeeds with UTF-8 BOM and formula-injection neutralization
      const csvRes = await fetch(`${baseUrl}/api/audit-logs/export?action=TEST_SENSITIVE_CHECK`, {
        headers: { Authorization: `Bearer ${adminToken}`, 'X-Requested-With': 'XMLHttpRequest' },
      });
      assert.equal(csvRes.status, 200);
      const buf = Buffer.from(await csvRes.arrayBuffer());
      assert.equal(buf[0], 0xef);
      assert.equal(buf[1], 0xbb);
      assert.equal(buf[2], 0xbf);
      const text = buf.toString('utf8');
      assert.ok(text.includes("'=CMD")); // formula neutralized with leading single quote!
    });
  });

  describe('3. User Activity & lastLoginAt Integrity', () => {
    it('updates lastLoginAt only on successful login and restricts user activity endpoints', async () => {
      const beforeFail = await mockPrisma.user.findUnique({ where: { id: cashierUser.id } });
      const prevLoginAt = beforeFail.lastLoginAt;

      // Failed login must NOT update lastLoginAt
      const failLogin = await request('/api/auth/login', {
        method: 'POST',
        body: { username: 'cashier', password: 'WrongPassword!' },
      });
      assert.equal(failLogin.status, 401);
      const afterFail = await mockPrisma.user.findUnique({ where: { id: cashierUser.id } });
      assert.equal(afterFail.lastLoginAt?.getTime(), prevLoginAt?.getTime());

      // Overview accessible to admin & manager, forbidden to cashier
      const ovRes = await request('/api/admin/user-activity/overview', { token: adminToken });
      assert.equal(ovRes.status, 200);
      assert.equal(ovRes.data.data.summary.activeUsersCount, 4);
      assert.ok(ovRes.data.data.latestLogins.length >= 1);
      assert.equal(ovRes.data.data.latestLogins[0].passwordHash, undefined);

      const userActRes = await request(`/api/admin/user-activity/${adminUser.id}`, {
        token: managerToken,
      });
      assert.equal(userActRes.status, 200);
      assert.equal(userActRes.data.data.user.username, 'admin');
      assert.equal(userActRes.data.data.user.passwordHash, undefined);

      const cashierActRes = await request('/api/admin/user-activity/overview', {
        token: cashierToken,
      });
      assert.equal(cashierActRes.status, 403);
    });
  });
});
