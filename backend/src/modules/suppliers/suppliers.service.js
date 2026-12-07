import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import { centsToDecimalString, formatDecimalValue, toCents } from '../../utils/money.js';
import { generateSupplierCode } from '../../utils/sequence.js';

function formatSupplier(s) {
  return {
    id: s.id,
    supplierCode: s.supplierCode,
    name: s.name,
    contactPerson: s.contactPerson ?? null,
    phone: s.phone ?? null,
    email: s.email ?? null,
    address: s.address ?? null,
    taxNumber: s.taxNumber ?? null,
    notes: s.notes ?? null,
    isActive: Boolean(s.isActive),
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

async function ensureNoDuplicateSupplier(prisma, { name, email, excludeId = null }) {
  const existingByName = await prisma.supplier.findFirst({
    where: {
      deletedAt: null,
      name: { equals: name, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });

  if (existingByName) {
    throw new AppError('A supplier with this name already exists', 409, {
      code: 'DUPLICATE_SUPPLIER_NAME',
    });
  }

  if (email) {
    const existingByEmail = await prisma.supplier.findFirst({
      where: {
        deletedAt: null,
        email: { equals: email, mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });

    if (existingByEmail) {
      throw new AppError('A supplier with this email address already exists', 409, {
        code: 'DUPLICATE_SUPPLIER_EMAIL',
      });
    }
  }
}

export async function listSuppliers({
  page = 1,
  limit = 10,
  search,
  isActive,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = { deletedAt: null };
  if (typeof isActive === 'boolean') where.isActive = isActive;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { supplierCode: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [total, records] = await Promise.all([
    prisma.supplier.count({ where }),
    prisma.supplier.findMany({
      where,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatSupplier),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getSupplierById(id) {
  const prisma = getPrismaClient();

  const supplier = await prisma.supplier.findFirst({
    where: { id, deletedAt: null },
  });

  if (!supplier) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  const purchases = await prisma.purchase.findMany({
    where: { supplierId: supplier.id },
    select: { status: true, totalAmount: true },
  });

  let receivedCount = 0;
  let draftCount = 0;
  let receivedTotalCents = 0n;

  for (const p of purchases) {
    if (p.status === 'RECEIVED') {
      receivedCount += 1;
      receivedTotalCents += toCents(p.totalAmount);
    } else if (p.status === 'DRAFT') {
      draftCount += 1;
    }
  }

  return {
    ...formatSupplier(supplier),
    summary: {
      totalPurchases: purchases.length,
      receivedPurchases: receivedCount,
      draftPurchases: draftCount,
      totalReceivedValue: centsToDecimalString(receivedTotalCents),
    },
  };
}

export async function createSupplier(data, actor, req) {
  const prisma = getPrismaClient();
  await ensureNoDuplicateSupplier(prisma, { name: data.name, email: data.email });

  const created = await prisma.$transaction(async (tx) => {
    const supplierCode = await generateSupplierCode(tx);
    return tx.supplier.create({
      data: {
        supplierCode,
        name: data.name,
        contactPerson: data.contactPerson ?? null,
        phone: data.phone ?? null,
        email: data.email ?? null,
        address: data.address ?? null,
        taxNumber: data.taxNumber ?? null,
        notes: data.notes ?? null,
        isActive: data.isActive ?? true,
      },
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'SUPPLIER_CREATED',
    entityType: 'Supplier',
    entityId: created.id,
    metadata: { supplierCode: created.supplierCode, name: created.name },
    req,
  });

  return formatSupplier(created);
}

export async function updateSupplier(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.supplier.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  const nextName = data.name !== undefined ? data.name : existing.name;
  const nextEmail = data.email !== undefined ? data.email : existing.email;

  await ensureNoDuplicateSupplier(prisma, {
    name: nextName,
    email: nextEmail,
    excludeId: existing.id,
  });

  const updated = await prisma.supplier.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.contactPerson !== undefined ? { contactPerson: data.contactPerson } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.taxNumber !== undefined ? { taxNumber: data.taxNumber } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'SUPPLIER_UPDATED',
    entityType: 'Supplier',
    entityId: updated.id,
    metadata: { supplierCode: updated.supplierCode, updatedFields: Object.keys(data) },
    req,
  });

  return formatSupplier(updated);
}

export async function updateSupplierStatus(id, isActive, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.supplier.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  const updated = await prisma.supplier.update({
    where: { id: existing.id },
    data: { isActive },
  });

  await recordAuditLog({
    userId: actor.id,
    action: isActive ? 'SUPPLIER_ACTIVATED' : 'SUPPLIER_DEACTIVATED',
    entityType: 'Supplier',
    entityId: updated.id,
    metadata: { supplierCode: updated.supplierCode, isActive },
    req,
  });

  return formatSupplier(updated);
}

export async function deleteSupplier(id, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.supplier.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  const purchaseCount = await prisma.purchase.count({
    where: { supplierId: existing.id },
  });

  if (purchaseCount > 0) {
    throw new AppError(
      'Cannot delete a supplier with associated purchase invoices. Deactivate the supplier instead.',
      400,
      { code: 'SUPPLIER_HAS_PURCHASES' }
    );
  }

  await prisma.supplier.update({
    where: { id: existing.id },
    data: { isActive: false, deletedAt: new Date() },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'SUPPLIER_DELETED',
    entityType: 'Supplier',
    entityId: existing.id,
    metadata: { supplierCode: existing.supplierCode, name: existing.name },
    req,
  });
}

export async function listSupplierPurchases(id, { page = 1, limit = 10, status, fromDate, toDate }) {
  const prisma = getPrismaClient();

  const supplier = await prisma.supplier.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });

  if (!supplier) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  const where = { supplierId: supplier.id };
  if (status) where.status = status;

  if (fromDate || toDate) {
    where.purchaseDate = {};
    if (fromDate) where.purchaseDate.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.purchaseDate.lte = end;
    }
  }

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    prisma.purchase.count({ where }),
    prisma.purchase.findMany({
      where,
      orderBy: { purchaseDate: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map((p) => ({
      id: p.id,
      purchaseNumber: p.purchaseNumber,
      supplierInvoiceNumber: p.supplierInvoiceNumber ?? null,
      purchaseDate: p.purchaseDate,
      status: p.status,
      totalAmount: formatDecimalValue(p.totalAmount),
      createdAt: p.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
