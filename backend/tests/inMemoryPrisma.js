import crypto from 'node:crypto';

export function createInMemoryPrisma() {
  const store = {
    roles: [],
    permissions: [],
    rolePermissions: [],
    users: [],
    refreshTokens: [],
    auditLogs: [],
    categories: [],
    products: [],
    stockMovements: [],
    stockAdjustments: [],
    documentSequences: [],
    suppliers: [],
    purchases: [],
    purchaseItems: [],
    sales: [],
    saleItems: [],
    salePayments: [],
    expenseCategories: [],
    expenses: [],
    systemSettings: [],
  };

  function id() {
    return crypto.randomBytes(8).toString('hex');
  }

  function hydrateRole(role, include = {}) {
    if (!role) return null;
    const out = { ...role };
    if (include.rolePermissions) {
      out.rolePermissions = store.rolePermissions
        .filter((rp) => rp.roleId === role.id)
        .map((rp) => ({
          ...rp,
          permission: store.permissions.find((p) => p.id === rp.permissionId) || null,
        }));
    }
    if (include._count?.select?.users) {
      out._count = {
        users: store.users.filter((u) => u.roleId === role.id && !u.deletedAt).length,
      };
    }
    return out;
  }

  function hydrateUser(user, include = {}) {
    if (!user) return null;
    const out = { ...user };
    if (include.role) {
      const role = store.roles.find((r) => r.id === user.roleId);
      out.role = hydrateRole(role, include.role.include || {});
    }
    return out;
  }

  function matchesWhere(record, where = {}) {
    for (const [key, cond] of Object.entries(where)) {
      if (key === 'OR' && Array.isArray(cond)) {
        if (!cond.some((sub) => matchesWhere(record, sub))) return false;
        continue;
      }
      if (key === 'role' && cond && typeof cond === 'object') {
        const role = store.roles.find((r) => r.id === record.roleId);
        if (!role || !matchesWhere(role, cond)) return false;
        continue;
      }
      if (key === 'category' && cond && typeof cond === 'object') {
        const cat =
          store.categories.find((c) => c.id === record.categoryId) ||
          store.expenseCategories.find((c) => c.id === record.categoryId);
        if (!cat || !matchesWhere(cat, cond)) return false;
        continue;
      }
      if (key === 'product' && cond && typeof cond === 'object') {
        const prod = store.products.find((p) => p.id === record.productId);
        if (!prod || !matchesWhere(prod, cond)) return false;
        continue;
      }
      if (key === 'supplier' && cond && typeof cond === 'object') {
        const sup = store.suppliers.find((s) => s.id === record.supplierId);
        if (!sup || !matchesWhere(sup, cond)) return false;
        continue;
      }
      const val = record[key];
      if (cond === null) {
        if (val !== null && val !== undefined) return false;
      } else if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        if ('not' in cond) {
          if (cond.not === null ? val === null || val === undefined : val === cond.not) return false;
        }
        if ('in' in cond && !cond.in.includes(val)) return false;
        if ('gte' in cond && !(val >= cond.gte)) return false;
        if ('gt' in cond && !(val > cond.gt)) return false;
        if ('lte' in cond && !(val <= cond.lte)) return false;
        if ('lt' in cond && !(val < cond.lt)) return false;
        if ('equals' in cond) {
          if (typeof val !== 'string') return false;
          const a = cond.mode === 'insensitive' ? val.toLowerCase() : val;
          const b = cond.mode === 'insensitive' ? cond.equals.toLowerCase() : cond.equals;
          if (a !== b) return false;
        }
        if ('contains' in cond) {
          if (typeof val !== 'string') return false;
          const haystack = cond.mode === 'insensitive' ? val.toLowerCase() : val;
          const needle = cond.mode === 'insensitive' ? cond.contains.toLowerCase() : cond.contains;
          if (!haystack.includes(needle)) return false;
        }
      } else if (val !== cond) {
        return false;
      }
    }
    return true;
  }

  const prisma = {
    _store: store,

    async $queryRaw() {
      return [{ '?column?': 1 }];
    },

    async $transaction(fn) {
      const snapshot = structuredClone(store);
      try {
        return await fn(prisma);
      } catch (err) {
        for (const k of Object.keys(snapshot)) {
          store[k] = snapshot[k];
        }
        throw err;
      }
    },

    async $disconnect() {},

    permission: {
      async upsert({ where, update, create }) {
        let existing = store.permissions.find((p) => p.key === where.key);
        if (existing) {
          Object.assign(existing, update);
          return { ...existing };
        }
        existing = { id: id(), createdAt: new Date(), ...create };
        store.permissions.push(existing);
        return { ...existing };
      },
      async findMany({ where, orderBy } = {}) {
        let items = store.permissions.filter((p) => matchesWhere(p, where));
        if (orderBy) {
          items = [...items].sort((a, b) => a.module.localeCompare(b.module) || a.key.localeCompare(b.key));
        }
        return items.map((p) => ({ ...p }));
      },
    },

    role: {
      async upsert({ where, update, create }) {
        let existing = store.roles.find((r) => r.name === where.name);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return { ...existing };
        }
        const now = new Date();
        existing = { id: id(), createdAt: now, updatedAt: now, ...create };
        store.roles.push(existing);
        return { ...existing };
      },
      async findUnique({ where, include } = {}) {
        const found = store.roles.find((r) => matchesWhere(r, where));
        return hydrateRole(found, include);
      },
      async findMany({ include } = {}) {
        return store.roles.map((r) => hydrateRole(r, include));
      },
      async delete({ where }) {
        const idx = store.roles.findIndex((r) => matchesWhere(r, where));
        if (idx >= 0) {
          return store.roles.splice(idx, 1)[0];
        }
        return null;
      },
    },

    rolePermission: {
      async count({ where } = {}) {
        return store.rolePermissions.filter((rp) => matchesWhere(rp, where)).length;
      },
      async createMany({ data = [], skipDuplicates = false }) {
        let count = 0;
        for (const item of data) {
          const exists = store.rolePermissions.some(
            (rp) => rp.roleId === item.roleId && rp.permissionId === item.permissionId
          );
          if (exists && skipDuplicates) continue;
          store.rolePermissions.push({ assignedAt: new Date(), ...item });
          count++;
        }
        return { count };
      },
      async deleteMany({ where } = {}) {
        const before = store.rolePermissions.length;
        store.rolePermissions = store.rolePermissions.filter((rp) => !matchesWhere(rp, where));
        return { count: before - store.rolePermissions.length };
      },
    },

    user: {
      async findUnique({ where, include } = {}) {
        const found = store.users.find((u) => matchesWhere(u, where));
        return hydrateUser(found, include);
      },
      async findFirst({ where, include } = {}) {
        const found = store.users.find((u) => matchesWhere(u, where));
        return hydrateUser(found, include);
      },
      async count({ where } = {}) {
        return store.users.filter((u) => matchesWhere(u, where)).length;
      },
      async findMany({ where, include, skip = 0, take } = {}) {
        let items = store.users
          .filter((u) => matchesWhere(u, where))
          .sort((a, b) => b.createdAt - a.createdAt);
        items = items.slice(skip, take ? skip + take : undefined);
        return items.map((u) => hydrateUser(u, include));
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          email: null,
          phone: null,
          isActive: true,
          lastLoginAt: null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.users.push(record);
        return hydrateUser(record, include);
      },
      async update({ where, data, include }) {
        const found = store.users.find((u) => matchesWhere(u, where));
        if (!found) throw new Error('User not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateUser(found, include);
      },
    },

    refreshToken: {
      async create({ data }) {
        const record = {
          id: id(),
          revokedAt: null,
          replacedByTokenId: null,
          createdAt: new Date(),
          ...data,
        };
        store.refreshTokens.push(record);
        return { ...record };
      },
      async findUnique({ where }) {
        const found = store.refreshTokens.find((rt) => matchesWhere(rt, where));
        return found ? { ...found } : null;
      },
      async update({ where, data }) {
        const found = store.refreshTokens.find((rt) => matchesWhere(rt, where));
        if (!found) throw new Error('RefreshToken not found');
        Object.assign(found, data);
        return { ...found };
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const rt of store.refreshTokens) {
          if (matchesWhere(rt, where)) {
            Object.assign(rt, data);
            count++;
          }
        }
        return { count };
      },
    },

    auditLog: {
      async create({ data }) {
        const record = {
          id: id(),
          description: null,
          metadata: null,
          ipAddress: null,
          userAgent: null,
          createdAt: new Date(),
          ...data,
        };
        store.auditLogs.push(record);
        return { ...record };
      },
      async count({ where } = {}) {
        return store.auditLogs.filter((l) => matchesWhere(l, where)).length;
      },
      async findUnique({ where, include } = {}) {
        const found = store.auditLogs.find((l) => matchesWhere(l, where));
        if (!found) return null;
        const out = { ...found };
        if (include?.user) {
          const u = store.users.find((x) => x.id === found.userId);
          out.user = u ? hydrateUser(u, include.user.include || {}) : null;
        }
        return out;
      },
      async findMany({ where, include, orderBy, skip = 0, take } = {}) {
        let items = store.auditLogs.filter((l) => matchesWhere(l, where));
        if (orderBy) {
          const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
          items = [...items].sort((a, b) => {
            for (const rule of rules) {
              const [field, dir] = Object.entries(rule)[0];
              const av = a[field] ?? '';
              const bv = b[field] ?? '';
              if (av < bv) return dir === 'desc' ? 1 : -1;
              if (av > bv) return dir === 'desc' ? -1 : 1;
            }
            return 0;
          });
        }
        const sliced = take !== undefined ? items.slice(skip, skip + take) : items.slice(skip);
        return sliced.map((l) => {
          const out = { ...l };
          if (include?.user) {
            const u = store.users.find((x) => x.id === l.userId);
            out.user = u ? hydrateUser(u, include.user.include || {}) : null;
          }
          return out;
        });
      },
    },

    systemSetting: {
      async findMany({ where } = {}) {
        return store.systemSettings.filter((s) => matchesWhere(s, where)).map((s) => ({ ...s }));
      },
      async findUnique({ where }) {
        const found = store.systemSettings.find((s) => matchesWhere(s, where));
        return found ? { ...found } : null;
      },
      async create({ data }) {
        const now = new Date();
        const record = {
          id: id(),
          valueType: 'STRING',
          description: null,
          updatedById: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.systemSettings.push(record);
        return { ...record };
      },
      async update({ where, data }) {
        const found = store.systemSettings.find((s) => matchesWhere(s, where));
        if (!found) throw new Error('SystemSetting not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return { ...found };
      },
    },

    category: {
      async findUnique({ where, include } = {}) {
        const found = store.categories.find((c) => matchesWhere(c, where));
        return hydrateCategory(found, include);
      },
      async findFirst({ where, include } = {}) {
        const found = store.categories.find((c) => matchesWhere(c, where));
        return hydrateCategory(found, include);
      },
      async count({ where } = {}) {
        return store.categories.filter((c) => matchesWhere(c, where)).length;
      },
      async findMany({ where, include, skip = 0, take } = {}) {
        let items = store.categories
          .filter((c) => matchesWhere(c, where))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
        items = items.slice(skip, take ? skip + take : undefined);
        return items.map((c) => hydrateCategory(c, include));
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          description: null,
          parentId: null,
          isActive: true,
          sortOrder: 0,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.categories.push(record);
        return hydrateCategory(record, include);
      },
      async update({ where, data, include }) {
        const found = store.categories.find((c) => matchesWhere(c, where));
        if (!found) throw new Error('Category not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateCategory(found, include);
      },
      async delete({ where }) {
        const idx = store.categories.findIndex((c) => matchesWhere(c, where));
        if (idx >= 0) return store.categories.splice(idx, 1)[0];
        return null;
      },
    },

    product: {
      async findUnique({ where, include } = {}) {
        const found = store.products.find((p) => matchesWhere(p, where));
        return hydrateProduct(found, include);
      },
      async findFirst({ where, include } = {}) {
        const found = store.products.find((p) => matchesWhere(p, where));
        return hydrateProduct(found, include);
      },
      async count({ where } = {}) {
        return store.products.filter((p) => matchesWhere(p, where)).length;
      },
      async findMany({ where, include, select, orderBy, skip = 0, take } = {}) {
        let items = store.products.filter((p) => matchesWhere(p, where));
        if (orderBy && typeof orderBy === 'object') {
          const [[field, dir]] = Object.entries(orderBy);
          items = [...items].sort((a, b) => {
            const av = a[field];
            const bv = b[field];
            if (av === bv) return 0;
            const cmp = av > bv ? 1 : -1;
            return dir === 'asc' ? cmp : -cmp;
          });
        }
        items = items.slice(skip, take ? skip + take : undefined);
        if (select) {
          return items.map((p) => {
            const out = {};
            for (const key of Object.keys(select)) {
              if (select[key]) out[key] = p[key];
            }
            return out;
          });
        }
        return items.map((p) => hydrateProduct(p, include));
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          barcode: null,
          description: null,
          quantity: 0,
          minStockLevel: 10,
          unit: 'PIECE',
          isActive: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.products.push(record);
        return hydrateProduct(record, include);
      },
      async update({ where, data, include }) {
        const found = store.products.find((p) => matchesWhere(p, where));
        if (!found) throw new Error('Product not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateProduct(found, include);
      },
    },

    stockMovement: {
      async create({ data, include }) {
        const record = {
          id: id(),
          previousQuantity: 0,
          newQuantity: 0,
          reason: null,
          reference: null,
          referenceType: null,
          referenceId: null,
          notes: null,
          idempotencyKey: null,
          createdById: null,
          createdAt: new Date(),
          ...data,
        };
        store.stockMovements.push(record);
        return hydrateMovement(record, include);
      },
      async findFirst({ where, include } = {}) {
        const found = store.stockMovements.find((m) => matchesWhere(m, where));
        return hydrateMovement(found, include);
      },
      async findUnique({ where, include } = {}) {
        const found = store.stockMovements.find((m) => matchesWhere(m, where));
        return hydrateMovement(found, include);
      },
      async count({ where } = {}) {
        return store.stockMovements.filter((m) => matchesWhere(m, where)).length;
      },
      async findMany({ where, include, orderBy, skip = 0, take } = {}) {
        let items = store.stockMovements.filter((m) => matchesWhere(m, where));
        if (orderBy && typeof orderBy === 'object') {
          const [[field, dir]] = Object.entries(orderBy);
          items = [...items].sort((a, b) => {
            const cmp = a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0;
            return dir === 'asc' ? cmp : -cmp;
          });
        } else {
          items = [...items].sort((a, b) => b.createdAt - a.createdAt);
        }
        items = items.slice(skip, take ? skip + take : undefined);
        return items.map((m) => hydrateMovement(m, include));
      },
      async update({ where, data, include }) {
        const found = store.stockMovements.find((m) => matchesWhere(m, where));
        if (!found) throw new Error('StockMovement not found');
        Object.assign(found, data);
        return hydrateMovement(found, include);
      },
    },

    stockAdjustment: {
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          notes: null,
          status: 'COMPLETED',
          movementId: null,
          reversedByAdjustmentId: null,
          idempotencyKey: null,
          createdById: null,
          approvedById: null,
          approvedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.stockAdjustments.push(record);
        return hydrateAdjustment(record, include);
      },
      async findUnique({ where, include } = {}) {
        const found = store.stockAdjustments.find((a) => matchesWhere(a, where));
        return hydrateAdjustment(found, include);
      },
      async count({ where } = {}) {
        return store.stockAdjustments.filter((a) => matchesWhere(a, where)).length;
      },
      async findMany({ where, include, skip = 0, take } = {}) {
        let items = store.stockAdjustments
          .filter((a) => matchesWhere(a, where))
          .sort((a, b) => b.createdAt - a.createdAt);
        items = items.slice(skip, take ? skip + take : undefined);
        return items.map((a) => hydrateAdjustment(a, include));
      },
      async update({ where, data, include }) {
        const found = store.stockAdjustments.find((a) => matchesWhere(a, where));
        if (!found) throw new Error('StockAdjustment not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateAdjustment(found, include);
      },
    },

    documentSequence: {
      async upsert({ where, update, create }) {
        let found = store.documentSequences.find((s) => s.key === where.key);
        if (found) {
          if (update.lastNumber?.increment) {
            found.lastNumber += update.lastNumber.increment;
          }
          found.updatedAt = new Date();
          return { ...found };
        }
        found = { key: create.key, lastNumber: create.lastNumber ?? 1, updatedAt: new Date() };
        store.documentSequences.push(found);
        return { ...found };
      },
    },

    supplier: {
      async findFirst({ where } = {}) {
        const found = store.suppliers.find((s) => matchesWhere(s, where));
        return found ? { ...found } : null;
      },
      async findUnique({ where } = {}) {
        const found = store.suppliers.find((s) => matchesWhere(s, where));
        return found ? { ...found } : null;
      },
      async count({ where } = {}) {
        return store.suppliers.filter((s) => matchesWhere(s, where)).length;
      },
      async findMany({ where, orderBy, skip = 0, take } = {}) {
        let items = store.suppliers.filter((s) => matchesWhere(s, where));
        if (orderBy && typeof orderBy === 'object') {
          const [[field, dir]] = Object.entries(orderBy);
          items = [...items].sort((a, b) => {
            const cmp = a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0;
            return dir === 'asc' ? cmp : -cmp;
          });
        }
        items = items.slice(skip, take ? skip + take : undefined);
        return items.map((s) => ({ ...s }));
      },
      async create({ data }) {
        const now = new Date();
        const record = {
          id: id(),
          contactPerson: null,
          phone: null,
          email: null,
          address: null,
          taxNumber: null,
          notes: null,
          isActive: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.suppliers.push(record);
        return { ...record };
      },
      async update({ where, data }) {
        const found = store.suppliers.find((s) => matchesWhere(s, where));
        if (!found) throw new Error('Supplier not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return { ...found };
      },
    },

    purchase: {
      async findFirst({ where, include } = {}) {
        const found = store.purchases.find((p) => matchesWhere(p, where));
        return hydratePurchase(found, include);
      },
      async findUnique({ where, include } = {}) {
        const found = store.purchases.find((p) => matchesWhere(p, where));
        return hydratePurchase(found, include);
      },
      async count({ where } = {}) {
        return store.purchases.filter((p) => matchesWhere(p, where)).length;
      },
      async findMany({ where, include, select, orderBy, skip = 0, take } = {}) {
        let items = store.purchases.filter((p) => matchesWhere(p, where));
        if (orderBy && typeof orderBy === 'object') {
          const [[field, dir]] = Object.entries(orderBy);
          items = [...items].sort((a, b) => {
            const cmp = a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0;
            return dir === 'asc' ? cmp : -cmp;
          });
        }
        items = items.slice(skip, take ? skip + take : undefined);
        if (select) {
          return items.map((p) => {
            const out = {};
            for (const k of Object.keys(select)) if (select[k]) out[k] = p[k];
            return out;
          });
        }
        return items.map((p) => hydratePurchase(p, include));
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          supplierInvoiceNumber: null,
          status: 'DRAFT',
          discountAmount: '0.00',
          notes: null,
          receivedById: null,
          receivedAt: null,
          cancelledById: null,
          cancelledAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.purchases.push(record);
        return hydratePurchase(record, include);
      },
      async update({ where, data, include }) {
        const found = store.purchases.find((p) => matchesWhere(p, where));
        if (!found) throw new Error('Purchase not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydratePurchase(found, include);
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const p of store.purchases) {
          if (matchesWhere(p, where)) {
            Object.assign(p, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },

    purchaseItem: {
      async create({ data }) {
        const record = {
          id: id(),
          skuSnapshot: null,
          lineDiscount: '0.00',
          createdAt: new Date(),
          ...data,
        };
        store.purchaseItems.push(record);
        return { ...record };
      },
      async deleteMany({ where } = {}) {
        const before = store.purchaseItems.length;
        store.purchaseItems = store.purchaseItems.filter((i) => !matchesWhere(i, where));
        return { count: before - store.purchaseItems.length };
      },
    },

    sale: {
      async findFirst({ where, include } = {}) {
        const found = store.sales.find((s) => matchesWhere(s, where));
        return hydrateSale(found, include);
      },
      async findUnique({ where, include } = {}) {
        const found = store.sales.find((s) => matchesWhere(s, where));
        return hydrateSale(found, include);
      },
      async count({ where } = {}) {
        return store.sales.filter((s) => matchesWhere(s, where)).length;
      },
      async findMany({ where, include, select, orderBy, skip = 0, take } = {}) {
        let items = store.sales.filter((s) => matchesWhere(s, where));
        if (orderBy && typeof orderBy === 'object') {
          const [[field, dir]] = Object.entries(orderBy);
          items = [...items].sort((a, b) => {
            const cmp = a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0;
            return dir === 'asc' ? cmp : -cmp;
          });
        }
        items = items.slice(skip, take ? skip + take : undefined);
        if (select) {
          return items.map((s) => {
            const out = {};
            for (const k of Object.keys(select)) if (select[k]) out[k] = s[k];
            return out;
          });
        }
        return items.map((s) => hydrateSale(s, include));
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          status: 'COMPLETED',
          saleDate: now,
          itemDiscountTotal: '0.00',
          invoiceDiscount: '0.00',
          discountAmount: '0.00',
          totalCost: '0.00',
          paymentMethod: 'CASH',
          idempotencyKey: null,
          cancelledById: null,
          cancelledAt: null,
          cancellationReason: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.sales.push(record);
        return hydrateSale(record, include);
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const s of store.sales) {
          if (matchesWhere(s, where)) {
            Object.assign(s, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },

    saleItem: {
      async create({ data }) {
        const record = {
          id: id(),
          skuSnapshot: null,
          lineDiscount: '0.00',
          createdAt: new Date(),
          ...data,
        };
        store.saleItems.push(record);
        return { ...record };
      },
    },

    salePayment: {
      async create({ data }) {
        const record = {
          id: id(),
          method: 'CASH',
          createdAt: new Date(),
          ...data,
        };
        store.salePayments.push(record);
        return { ...record };
      },
    },

    expenseCategory: {
      async findMany({ where, include, orderBy } = {}) {
        let items = store.expenseCategories.filter((c) => matchesWhere(c, where));
        if (orderBy) {
          const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
          items = [...items].sort((a, b) => {
            for (const rule of rules) {
              const [field, dir] = Object.entries(rule)[0];
              const av = a[field] ?? '';
              const bv = b[field] ?? '';
              if (av < bv) return dir === 'desc' ? 1 : -1;
              if (av > bv) return dir === 'desc' ? -1 : 1;
            }
            return 0;
          });
        }
        return items.map((c) => hydrateExpenseCategory(c, include));
      },
      async findUnique({ where, include }) {
        const item = store.expenseCategories.find((c) => matchesWhere(c, where));
        return hydrateExpenseCategory(item, include);
      },
      async findFirst({ where, include } = {}) {
        const item = store.expenseCategories.find((c) => matchesWhere(c, where));
        return hydrateExpenseCategory(item, include);
      },
      async count({ where } = {}) {
        return store.expenseCategories.filter((c) => matchesWhere(c, where)).length;
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          nameAr: null,
          description: null,
          isActive: true,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.expenseCategories.push(record);
        return hydrateExpenseCategory(record, include);
      },
      async update({ where, data, include }) {
        const item = store.expenseCategories.find((c) => matchesWhere(c, where));
        if (!item) throw new Error('ExpenseCategory not found');
        Object.assign(item, data, { updatedAt: new Date() });
        return hydrateExpenseCategory(item, include);
      },
      async delete({ where }) {
        const idx = store.expenseCategories.findIndex((c) => matchesWhere(c, where));
        if (idx === -1) throw new Error('ExpenseCategory not found');
        const [removed] = store.expenseCategories.splice(idx, 1);
        return { ...removed };
      },
    },

    expense: {
      async findMany({ where, include, orderBy, skip = 0, take } = {}) {
        let items = store.expenses.filter((e) => matchesWhere(e, where));
        if (orderBy) {
          const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
          items = [...items].sort((a, b) => {
            for (const rule of rules) {
              const [field, dir] = Object.entries(rule)[0];
              const av = a[field] ?? '';
              const bv = b[field] ?? '';
              if (av < bv) return dir === 'desc' ? 1 : -1;
              if (av > bv) return dir === 'desc' ? -1 : 1;
            }
            return 0;
          });
        }
        const sliced = take !== undefined ? items.slice(skip, skip + take) : items.slice(skip);
        return sliced.map((e) => hydrateExpense(e, include));
      },
      async findUnique({ where, include }) {
        const item = store.expenses.find((e) => matchesWhere(e, where));
        return hydrateExpense(item, include);
      },
      async findFirst({ where, include } = {}) {
        const item = store.expenses.find((e) => matchesWhere(e, where));
        return hydrateExpense(item, include);
      },
      async count({ where } = {}) {
        return store.expenses.filter((e) => matchesWhere(e, where)).length;
      },
      async create({ data, include }) {
        const now = new Date();
        const record = {
          id: id(),
          description: null,
          paymentMethod: 'CASH',
          status: 'RECORDED',
          referenceNumber: null,
          notes: null,
          updatedById: null,
          voidedById: null,
          voidedAt: null,
          voidReason: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        store.expenses.push(record);
        return hydrateExpense(record, include);
      },
      async update({ where, data, include }) {
        const item = store.expenses.find((e) => matchesWhere(e, where));
        if (!item) throw new Error('Expense not found');
        Object.assign(item, data, { updatedAt: new Date() });
        return hydrateExpense(item, include);
      },
    },
  };

  function hydrateExpenseCategory(cat, include = {}) {
    if (!cat) return null;
    const out = { ...cat };
    if (include?._count?.select?.expenses) {
      out._count = {
        expenses: store.expenses.filter((e) => e.categoryId === cat.id).length,
      };
    }
    return out;
  }

  function hydrateExpense(exp, include = {}) {
    if (!exp) return null;
    const out = { ...exp };
    if (include?.category) {
      out.category = store.expenseCategories.find((c) => c.id === exp.categoryId) || null;
    }
    if (include?.createdBy) {
      out.createdBy = store.users.find((u) => u.id === exp.createdById) || null;
    }
    if (include?.updatedBy) {
      out.updatedBy = store.users.find((u) => u.id === exp.updatedById) || null;
    }
    if (include?.voidedBy) {
      out.voidedBy = store.users.find((u) => u.id === exp.voidedById) || null;
    }
    return out;
  }

  function hydrateSale(s, include = {}) {
    if (!s) return null;
    const out = { ...s };
    if (include?.cashier) {
      out.cashier = store.users.find((u) => u.id === s.cashierId) || null;
    }
    if (include?.cancelledBy) {
      out.cancelledBy = store.users.find((u) => u.id === s.cancelledById) || null;
    }
    if (include?.items) {
      out.items = store.saleItems.filter((i) => i.saleId === s.id).map((i) => ({ ...i }));
    }
    if (include?.payments) {
      out.payments = store.salePayments.filter((p) => p.saleId === s.id).map((p) => ({ ...p }));
    }
    return out;
  }

  function hydratePurchase(p, include = {}) {
    if (!p) return null;
    const out = { ...p };
    if (include?.supplier) {
      out.supplier = store.suppliers.find((s) => s.id === p.supplierId) || null;
    }
    if (include?.createdBy) {
      out.createdBy = store.users.find((u) => u.id === p.createdById) || null;
    }
    if (include?.receivedBy) {
      out.receivedBy = store.users.find((u) => u.id === p.receivedById) || null;
    }
    if (include?.cancelledBy) {
      out.cancelledBy = store.users.find((u) => u.id === p.cancelledById) || null;
    }
    if (include?.items) {
      out.items = store.purchaseItems
        .filter((i) => i.purchaseId === p.id)
        .map((i) => ({ ...i }));
    }
    return out;
  }

  function hydrateMovement(m, include = {}) {
    if (!m) return null;
    const out = { ...m };
    if (include?.product) {
      out.product = store.products.find((p) => p.id === m.productId) || null;
    }
    if (include?.createdBy) {
      out.createdBy = store.users.find((u) => u.id === m.createdById) || null;
    }
    return out;
  }

  function hydrateAdjustment(a, include = {}) {
    if (!a) return null;
    const out = { ...a };
    if (include?.product) {
      out.product = store.products.find((p) => p.id === a.productId) || null;
    }
    if (include?.createdBy) {
      out.createdBy = store.users.find((u) => u.id === a.createdById) || null;
    }
    if (include?.approvedBy) {
      out.approvedBy = store.users.find((u) => u.id === a.approvedById) || null;
    }
    return out;
  }

  function hydrateCategory(cat, include = {}) {
    if (!cat) return null;
    const out = { ...cat };
    if (include?.parent) {
      out.parent = store.categories.find((c) => c.id === cat.parentId) || null;
    }
    if (include?.children) {
      const childWhere = typeof include.children === 'object' ? include.children.where : undefined;
      out.children = store.categories
        .filter((c) => c.parentId === cat.id && matchesWhere(c, childWhere))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name))
        .map((child) =>
          hydrateCategory(child, typeof include.children === 'object' ? include.children.include : undefined)
        );
    }
    if (include?._count?.select) {
      out._count = {};
      if (include._count.select.children) {
        out._count.children = store.categories.filter((c) => c.parentId === cat.id).length;
      }
      if (include._count.select.products) {
        const prodWhere =
          typeof include._count.select.products === 'object'
            ? include._count.select.products.where
            : undefined;
        out._count.products = store.products.filter(
          (p) => p.categoryId === cat.id && matchesWhere(p, prodWhere)
        ).length;
      }
    }
    return out;
  }

  function hydrateProduct(prod, include = {}) {
    if (!prod) return null;
    const out = { ...prod };
    if (include?.category) {
      const cat = store.categories.find((c) => c.id === prod.categoryId);
      out.category = hydrateCategory(
        cat,
        typeof include.category === 'object' ? include.category.include : undefined
      );
    }
    if (include?.stockMovements) {
      out.stockMovements = store.stockMovements
        .filter((m) => m.productId === prod.id)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((m) => ({
          ...m,
          createdBy: store.users.find((u) => u.id === m.createdById) || null,
        }));
    }
    return out;
  }

  return prisma;
}
