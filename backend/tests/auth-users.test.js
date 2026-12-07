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

function extractCookie(setCookieHeader, name) {
  if (!setCookieHeader) return null;
  const parts = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const header of parts) {
    const match = header.match(new RegExp(`${name}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

describe('Phase 03 — Authentication, Users & Permissions API', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminRole;
  let cashierRole;
  let adminUser;
  let cashierUser;
  let inactiveUser;

  before(async () => {
    prisma = createInMemoryPrisma();
    setPrismaClientForTesting(prisma);

    // Verify idempotent seeding (run twice!)
    await seedRolesAndPermissions(prisma);
    await seedRolesAndPermissions(prisma);

    assert.equal(prisma._store.roles.length, 4, 'Should seed exactly 4 system roles without duplicates');

    adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });

    const passwordHash = await bcrypt.hash('AdminPass123', 10);
    adminUser = await prisma.user.create({
      data: {
        fullName: 'Library Admin',
        username: 'admin',
        email: 'admin@gabal.local',
        passwordHash,
        roleId: adminRole.id,
        isActive: true,
      },
    });

    cashierUser = await prisma.user.create({
      data: {
        fullName: 'Branch Cashier',
        username: 'cashier1',
        passwordHash: await bcrypt.hash('CashierPass123', 10),
        roleId: cashierRole.id,
        isActive: true,
      },
    });

    inactiveUser = await prisma.user.create({
      data: {
        fullName: 'Disabled Staff',
        username: 'disabled1',
        passwordHash: await bcrypt.hash('DisabledPass123', 10),
        roleId: cashierRole.id,
        isActive: false,
      },
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  async function request(path, { method = 'GET', body, token, cookie, headers = {} } = {}) {
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers,
    };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (cookie) reqHeaders.Cookie = `gabal_refresh_token=${cookie}`;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const json = await res.json();
    const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : res.headers.get('set-cookie');
    return { status: res.status, json, setCookie };
  }

  it('rejects login with invalid username', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'unknown_user', password: 'SomePassword1' },
    });
    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('rejects login with invalid password', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'WrongPassword1' },
    });
    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('rejects login for inactive account', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'disabled1', password: 'DisabledPass123' },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, 'ACCOUNT_INACTIVE');
  });

  it('logs in successfully, sets HTTP-only refresh cookie, and excludes passwordHash', async () => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'AdminPass123' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.ok(res.json.data.accessToken);
    assert.equal(res.json.data.user.username, 'admin');
    assert.equal(res.json.data.user.passwordHash, undefined);
    assert.ok(res.json.data.user.permissions.includes('users.create'));

    const cookieVal = extractCookie(res.setCookie, 'gabal_refresh_token');
    assert.ok(cookieVal, 'Refresh cookie should be set');
    assert.match(String(res.setCookie), /HttpOnly/i);
  });

  it('enforces CSRF header on /api/auth/refresh, rotates refresh token, and rejects revoked reuse', async () => {
    const loginRes = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'AdminPass123' },
    });
    const firstRefresh = extractCookie(loginRes.setCookie, 'gabal_refresh_token');

    // Missing CSRF header -> 403
    const csrfFail = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: firstRefresh,
    });
    assert.equal(csrfFail.status, 403);

    // Valid refresh with CSRF header -> 200 + rotated token
    const refreshRes = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: firstRefresh,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(refreshRes.status, 200);
    const secondRefresh = extractCookie(refreshRes.setCookie, 'gabal_refresh_token');
    assert.ok(secondRefresh);
    assert.notEqual(secondRefresh, firstRefresh, 'Refresh token must rotate');

    // Reusing the revoked first token -> 401 + revokes active sessions
    const reuseRes = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: firstRefresh,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(reuseRes.status, 401);
    assert.equal(reuseRes.json.error.code, 'TOKEN_REUSE_DETECTED');

    // Second token should also be invalidated after reuse detection
    const secondAfterReuse = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: secondRefresh,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(secondAfterReuse.status, 401);
  });

  it('logs out and revokes refresh token', async () => {
    const loginRes = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'AdminPass123' },
    });
    const refreshCookie = extractCookie(loginRes.setCookie, 'gabal_refresh_token');

    const logoutRes = await request('/api/auth/logout', {
      method: 'POST',
      cookie: refreshCookie,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(logoutRes.status, 200);

    const refreshAfterLogout = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: refreshCookie,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(refreshAfterLogout.status, 401);
  });

  it('blocks unauthorized API access (401) and enforces permission denial (403)', async () => {
    const unauth = await request('/api/users');
    assert.equal(unauth.status, 401);

    const cashierLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'cashier1', password: 'CashierPass123' },
    });
    const cashierToken = cashierLogin.json.data.accessToken;

    const forbiddenUsers = await request('/api/users', { token: cashierToken });
    assert.equal(forbiddenUsers.status, 403);

    const forbiddenRoles = await request('/api/roles', { token: cashierToken });
    assert.equal(forbiddenRoles.status, 403);

    // /api/auth/me works for authenticated cashier
    const meRes = await request('/api/auth/me', { token: cashierToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.data.user.username, 'cashier1');
  });

  it('supports user CRUD, duplicate username & invalid role rejection, password reset, and last-admin protection', async () => {
    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'AdminPass123' },
    });
    const adminToken = adminLogin.json.data.accessToken;

    // List users with query params (Express 5 req.query validation)
    const listRes = await request('/api/users?page=1&limit=10&isActive=true', {
      token: adminToken,
    });
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.json.data.items));
    assert.ok(listRes.json.data.items.length >= 2);

    // Create user
    const createRes = await request('/api/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Inventory Clerk',
        username: 'inv_clerk',
        email: 'clerk@gabal.local',
        password: 'ClerkPass123',
        roleId: cashierRole.id,
      },
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.json.data.user.id;
    assert.equal(createRes.json.data.user.passwordHash, undefined);

    // Duplicate username rejected
    const dupRes = await request('/api/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Duplicate User',
        username: 'inv_clerk',
        password: 'AnotherPass123',
        roleId: cashierRole.id,
      },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.json.error.code, 'DUPLICATE_USERNAME');

    // Invalid role rejected
    const badRoleRes = await request('/api/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Bad Role User',
        username: 'bad_role_user',
        password: 'ValidPass123',
        roleId: 'nonexistent-role-id',
      },
    });
    assert.equal(badRoleRes.status, 400);
    assert.equal(badRoleRes.json.error.code, 'INVALID_ROLE');

    // Update user (rejects password field via mass-assignment strict schema)
    const massAssignRes = await request(`/api/users/${createdId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { fullName: 'Updated Name', password: 'HackedPassword1' },
    });
    assert.equal(massAssignRes.status, 400);

    const updateRes = await request(`/api/users/${createdId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { fullName: 'Updated Clerk' },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.data.user.fullName, 'Updated Clerk');

    // Password reset revokes existing sessions and updates login password
    const clerkLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'inv_clerk', password: 'ClerkPass123' },
    });
    const clerkCookie = extractCookie(clerkLogin.setCookie, 'gabal_refresh_token');

    const resetRes = await request(`/api/users/${createdId}/reset-password`, {
      method: 'PATCH',
      token: adminToken,
      body: { newPassword: 'NewClerkPass456' },
    });
    assert.equal(resetRes.status, 200);

    const clerkRefreshAfterReset = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: clerkCookie,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(clerkRefreshAfterReset.status, 401);

    const clerkNewLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { username: 'inv_clerk', password: 'NewClerkPass456' },
    });
    assert.equal(clerkNewLogin.status, 200);

    // Last active Admin protection: cannot demote or deactivate the sole active Admin
    const demoteLastAdmin = await request(`/api/users/${adminUser.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { roleId: cashierRole.id },
    });
    assert.equal(demoteLastAdmin.status, 400);
    assert.equal(demoteLastAdmin.json.error.code, 'LAST_ACTIVE_ADMIN_PROTECTED');

    const selfDeactivate = await request(`/api/users/${adminUser.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(selfDeactivate.status, 400);

    // System role deletion protection
    const deleteSystemRole = await request(`/api/roles/${cashierRole.id}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteSystemRole.status, 400);
    assert.equal(deleteSystemRole.json.error.code, 'SYSTEM_ROLE_PROTECTED');

    // Audit logs recorded without secrets
    assert.ok(prisma._store.auditLogs.length >= 6);
    const auditJson = JSON.stringify(prisma._store.auditLogs);
    assert.ok(!auditJson.includes('AdminPass123'));
    assert.ok(!auditJson.includes('NewClerkPass456'));
  });
});
