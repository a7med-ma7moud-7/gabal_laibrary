import { getPrismaClient } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import {
  calculateWeightedAverageCost,
  centsToDecimalString,
  formatDecimalValue,
  toCents,
} from '../../utils/money.js';
import { generatePurchaseNumber } from '../../utils/sequence.js';
import { increaseStock } from '../inventory/inventory.service.js';

const purchaseLocks = new Map();

async function withPurchaseLock(purchaseId, fn) {
  if (!env.isTest) {
    return fn();
  }
  const prev = purchaseLocks.get(purchaseId) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  purchaseLocks.set(purchaseId, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (purchaseLocks.get(purchaseId) === chained) {
      purchaseLocks.delete(purchaseId);
    }
  }
}

const PURCHASE_INCLUDE = {
  supplier: {
    select: {
      id: true,
      supplierCode: true,
      name: true,
      phone: true,
      email: true,
      isActive: true,
    },
  },
  createdBy: { select: { id: true, fullName: true, username: true } },
  receivedBy: { select: { id: true, fullName: true, username: true } },
  cancelledBy: { select: { id: true, fullName: true, username: true } },
  items: {
    orderBy: { createdAt: 'asc' },
  },
};

function formatPurchase(p) {
  return {
    id: p.id,
    purchaseNumber: p.purchaseNumber,
    supplierId: p.supplierId,
    supplier: p.supplier
      ? {
          id: p.supplier.id,
          supplierCode: p.supplier.supplierCode,
          name: p.supplier.name,
          phone: p.supplier.phone ?? null,
          email: p.supplier.email ?? null,
          isActive: Boolean(p.supplier.isActive),
        }
      : null,
    supplierInvoiceNumber: p.supplierInvoiceNumber ?? null,
    purchaseDate: p.purchaseDate,
    status: p.status,
    subtotal: formatDecimalValue(p.subtotal),
    discountAmount: formatDecimalValue(p.discountAmount),
    totalAmount: formatDecimalValue(p.totalAmount),
    notes: p.notes ?? null,
    createdBy: p.createdBy || null,
    receivedBy: p.receivedBy || null,
    receivedAt: p.receivedAt ?? null,
    cancelledBy: p.cancelledBy || null,
    cancelledAt: p.cancelledAt ?? null,
    items: (p.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot,
      skuSnapshot: item.skuSnapshot ?? null,
      quantity: item.quantity,
      unitCost: formatDecimalValue(item.unitCost),
      lineDiscount: formatDecimalValue(item.lineDiscount),
      lineTotal: formatDecimalValue(item.lineTotal),
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

async function validateActiveSupplier(db, supplierId) {
  const supplier = await db.supplier.findFirst({
    where: { id: supplierId, deletedAt: null },
  });

  if (!supplier) {
    throw new AppError('Supplier not found', 404, { code: 'SUPPLIER_NOT_FOUND' });
  }

  if (!supplier.isActive) {
    throw new AppError('Selected supplier is inactive and cannot be used', 400, {
      code: 'SUPPLIER_INACTIVE',
    });
  }

  return supplier;
}

async function ensureUniqueSupplierInvoiceNumber(db, { supplierId, supplierInvoiceNumber, excludeId = null }) {
  if (!supplierInvoiceNumber) return;

  const existing = await db.purchase.findFirst({
    where: {
      supplierId,
      supplierInvoiceNumber: { equals: supplierInvoiceNumber, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });

  if (existing) {
    throw new AppError(
      'This supplier invoice number has already been recorded for the selected supplier',
      409,
      { code: 'DUPLICATE_SUPPLIER_INVOICE_NUMBER' }
    );
  }
}

async function validateAndCalculateItems(db, rawItems, discountAmountStr = '0.00') {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError('Purchase invoice must contain at least one item', 400, {
      code: 'EMPTY_PURCHASE_ITEMS',
    });
  }

  const seenProductIds = new Set();
  for (const item of rawItems) {
    if (seenProductIds.has(item.productId)) {
      throw new AppError('Duplicate product lines are not allowed in the same purchase invoice', 400, {
        code: 'DUPLICATE_PRODUCT_IN_INVOICE',
      });
    }
    seenProductIds.add(item.productId);
  }

  const products = await db.product.findMany({
    where: { id: { in: [...seenProductIds] }, deletedAt: null },
    include: {
      category: {
        include: { parent: true },
      },
    },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  let subtotalCents = 0n;
  const computedItems = [];

  for (const item of rawItems) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new AppError(`Product not found: ${item.productId}`, 404, {
        code: 'PRODUCT_NOT_FOUND',
      });
    }

    if (!product.isActive) {
      throw new AppError(`Product "${product.name}" is inactive and cannot be purchased`, 400, {
        code: 'PRODUCT_INACTIVE',
      });
    }

    if (!product.category?.isActive || (product.category.parent && !product.category.parent.isActive)) {
      throw new AppError(
        `Category for product "${product.name}" is inactive and cannot be used`,
        400,
        { code: 'PRODUCT_CATEGORY_INACTIVE' }
      );
    }

    const unitCostCents = toCents(item.unitCost);
    const lineDiscountCents = toCents(item.lineDiscount || '0.00');
    const lineSubtotalCents = BigInt(item.quantity) * unitCostCents;

    if (lineDiscountCents < 0n) {
      throw new AppError('Line discount cannot be negative', 400, {
        code: 'INVALID_LINE_DISCOUNT',
      });
    }

    if (lineDiscountCents > lineSubtotalCents) {
      throw new AppError(
        `Line discount for "${product.name}" cannot exceed the line subtotal`,
        400,
        { code: 'DISCOUNT_EXCEEDS_SUBTOTAL' }
      );
    }

    const lineTotalCents = lineSubtotalCents - lineDiscountCents;
    subtotalCents += lineTotalCents;

    computedItems.push({
      productId: product.id,
      productNameSnapshot: product.name,
      skuSnapshot: product.sku,
      quantity: item.quantity,
      unitCost: centsToDecimalString(unitCostCents),
      lineDiscount: centsToDecimalString(lineDiscountCents),
      lineTotal: centsToDecimalString(lineTotalCents),
    });
  }

  const invoiceDiscountCents = toCents(discountAmountStr || '0.00');
  if (invoiceDiscountCents < 0n) {
    throw new AppError('Invoice discount cannot be negative', 400, {
      code: 'INVALID_INVOICE_DISCOUNT',
    });
  }

  if (invoiceDiscountCents > subtotalCents) {
    throw new AppError('Invoice discount cannot exceed the invoice subtotal', 400, {
      code: 'DISCOUNT_EXCEEDS_SUBTOTAL',
    });
  }

  const totalAmountCents = subtotalCents - invoiceDiscountCents;

  return {
    items: computedItems,
    subtotal: centsToDecimalString(subtotalCents),
    discountAmount: centsToDecimalString(invoiceDiscountCents),
    totalAmount: centsToDecimalString(totalAmountCents),
  };
}

export async function listPurchases({
  page = 1,
  limit = 10,
  search,
  supplierId,
  status,
  fromDate,
  toDate,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = {};
  if (supplierId) where.supplierId = supplierId;
  if (status) where.status = status;

  if (fromDate || toDate) {
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      throw new AppError('Start date cannot be after end date', 400, {
        code: 'INVALID_DATE_RANGE',
      });
    }
    where.purchaseDate = {};
    if (fromDate) where.purchaseDate.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.purchaseDate.lte = end;
    }
  }

  if (search) {
    where.OR = [
      { purchaseNumber: { contains: search, mode: 'insensitive' } },
      { supplierInvoiceNumber: { contains: search, mode: 'insensitive' } },
      { supplier: { name: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [total, records] = await Promise.all([
    prisma.purchase.count({ where }),
    prisma.purchase.findMany({
      where,
      include: PURCHASE_INCLUDE,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatPurchase),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPurchaseById(id) {
  const prisma = getPrismaClient();
  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: PURCHASE_INCLUDE,
  });

  if (!purchase) {
    throw new AppError('Purchase invoice not found', 404, { code: 'PURCHASE_NOT_FOUND' });
  }

  return formatPurchase(purchase);
}

export async function createPurchase(data, actor, req) {
  const prisma = getPrismaClient();

  await validateActiveSupplier(prisma, data.supplierId);
  await ensureUniqueSupplierInvoiceNumber(prisma, {
    supplierId: data.supplierId,
    supplierInvoiceNumber: data.supplierInvoiceNumber,
  });

  const calculated = await validateAndCalculateItems(prisma, data.items, data.discountAmount);

  const created = await prisma.$transaction(async (tx) => {
    const purchaseNumber = await generatePurchaseNumber(tx);

    const purchase = await tx.purchase.create({
      data: {
        purchaseNumber,
        supplierId: data.supplierId,
        supplierInvoiceNumber: data.supplierInvoiceNumber ?? null,
        purchaseDate: new Date(data.purchaseDate),
        status: 'DRAFT',
        subtotal: calculated.subtotal,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        notes: data.notes ?? null,
        createdById: actor.id,
      },
    });

    for (const item of calculated.items) {
      await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          ...item,
        },
      });
    }

    return tx.purchase.findUnique({
      where: { id: purchase.id },
      include: PURCHASE_INCLUDE,
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PURCHASE_CREATED',
    entityType: 'Purchase',
    entityId: created.id,
    metadata: {
      purchaseNumber: created.purchaseNumber,
      supplierId: created.supplierId,
      itemCount: calculated.items.length,
      totalAmount: calculated.totalAmount,
    },
    req,
  });

  return formatPurchase(created);
}

export async function updatePurchase(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.purchase.findUnique({
    where: { id },
    include: PURCHASE_INCLUDE,
  });

  if (!existing) {
    throw new AppError('Purchase invoice not found', 404, { code: 'PURCHASE_NOT_FOUND' });
  }

  if (existing.status !== 'DRAFT') {
    throw new AppError('Only DRAFT purchase invoices can be edited', 400, {
      code: 'PURCHASE_NOT_EDITABLE',
    });
  }

  const nextSupplierId = data.supplierId !== undefined ? data.supplierId : existing.supplierId;
  const nextSupplierInvoiceNumber =
    data.supplierInvoiceNumber !== undefined
      ? data.supplierInvoiceNumber
      : existing.supplierInvoiceNumber;
  const nextDiscountAmount =
    data.discountAmount !== undefined
      ? data.discountAmount
      : formatDecimalValue(existing.discountAmount);

  await validateActiveSupplier(prisma, nextSupplierId);
  await ensureUniqueSupplierInvoiceNumber(prisma, {
    supplierId: nextSupplierId,
    supplierInvoiceNumber: nextSupplierInvoiceNumber,
    excludeId: existing.id,
  });

  const itemsInput = data.items
    ? data.items
    : existing.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitCost: formatDecimalValue(i.unitCost),
        lineDiscount: formatDecimalValue(i.lineDiscount),
      }));

  const calculated = await validateAndCalculateItems(prisma, itemsInput, nextDiscountAmount);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.purchase.update({
      where: { id: existing.id },
      data: {
        supplierId: nextSupplierId,
        supplierInvoiceNumber: nextSupplierInvoiceNumber ?? null,
        ...(data.purchaseDate !== undefined ? { purchaseDate: new Date(data.purchaseDate) } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        subtotal: calculated.subtotal,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
      },
    });

    if (data.items) {
      await tx.purchaseItem.deleteMany({ where: { purchaseId: existing.id } });
      for (const item of calculated.items) {
        await tx.purchaseItem.create({
          data: {
            purchaseId: existing.id,
            ...item,
          },
        });
      }
    }

    return tx.purchase.findUnique({
      where: { id: existing.id },
      include: PURCHASE_INCLUDE,
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PURCHASE_UPDATED',
    entityType: 'Purchase',
    entityId: updated.id,
    metadata: {
      purchaseNumber: updated.purchaseNumber,
      updatedFields: Object.keys(data),
      totalAmount: calculated.totalAmount,
    },
    req,
  });

  return formatPurchase(updated);
}

export async function receivePurchase(id, actor, req) {
  if (!actor.permissions?.includes('inventory.update')) {
    throw new AppError('Inventory update permission is required to receive purchases', 403, {
      code: 'INVENTORY_PERMISSION_REQUIRED',
    });
  }

  const prisma = getPrismaClient();

  const result = await withPurchaseLock(id, () =>
    prisma.$transaction(async (tx) => {
      // Lock the purchase row on PostgreSQL to prevent concurrent duplicate receiving
      if (!env.isTest && typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM "Purchase" WHERE id = ${id} FOR UPDATE`;
      }

      const purchase = await tx.purchase.findUnique({
        where: { id },
        include: PURCHASE_INCLUDE,
      });

      if (!purchase) {
        throw new AppError('Purchase invoice not found', 404, { code: 'PURCHASE_NOT_FOUND' });
      }

      if (purchase.status === 'RECEIVED') {
        throw new AppError('This purchase invoice has already been received', 409, {
          code: 'PURCHASE_ALREADY_RECEIVED',
        });
      }

      if (purchase.status === 'CANCELLED') {
        throw new AppError('Cancelled purchase invoices cannot be received', 400, {
          code: 'PURCHASE_CANCELLED',
        });
      }

      await validateActiveSupplier(tx, purchase.supplierId);

      // Re-validate all items & recalculate totals authoritatively inside the transaction
      const recalculated = await validateAndCalculateItems(
        tx,
        purchase.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitCost: formatDecimalValue(item.unitCost),
          lineDiscount: formatDecimalValue(item.lineDiscount),
        })),
        formatDecimalValue(purchase.discountAmount)
      );

      // Atomic conditional status transition guard (DRAFT -> RECEIVED)
      const now = new Date();
      const transition = await tx.purchase.updateMany({
        where: { id: purchase.id, status: 'DRAFT' },
        data: {
          status: 'RECEIVED',
          subtotal: recalculated.subtotal,
          discountAmount: recalculated.discountAmount,
          totalAmount: recalculated.totalAmount,
          receivedById: actor.id,
          receivedAt: now,
        },
      });

      if (transition.count !== 1) {
        throw new AppError('This purchase invoice has already been received or modified', 409, {
          code: 'PURCHASE_ALREADY_RECEIVED',
        });
      }

      const costWarnings = [];

      // Increase stock via centralized Inventory Service & update weighted average cost
      for (const item of recalculated.items) {
        const productBefore = await tx.product.findUnique({
          where: { id: item.productId },
          select: { id: true, name: true, quantity: true, averageCost: true },
        });

        const movement = await increaseStock({
          productId: item.productId,
          quantity: item.quantity,
          movementType: 'PURCHASE_RECEIVED',
          reason: 'OTHER',
          reference: purchase.purchaseNumber,
          referenceType: 'PURCHASE',
          referenceId: purchase.id,
          notes: `Received via purchase invoice ${purchase.purchaseNumber}`,
          actor,
          tx,
          req,
        });

        const avgResult = calculateWeightedAverageCost({
          previousQty: movement.previousQuantity,
          previousAverageCost: productBefore?.averageCost ?? null,
          receivedQty: item.quantity,
          receivedUnitCost: item.unitCost,
        });

        if (avgResult.warning) {
          costWarnings.push({
            productId: item.productId,
            productName: item.productNameSnapshot,
            code: avgResult.warning,
          });
        }

        await tx.product.update({
          where: { id: item.productId },
          data: {
            purchasePrice: item.unitCost,
            ...(avgResult.averageCost !== null ? { averageCost: avgResult.averageCost } : {}),
          },
        });
      }

      const finalPurchase = await tx.purchase.findUnique({
        where: { id: purchase.id },
        include: PURCHASE_INCLUDE,
      });

      return { purchase: formatPurchase(finalPurchase), costWarnings };
    })
  );

  const totalQty = result.purchase.items.reduce((sum, i) => sum + i.quantity, 0);

  await recordAuditLog({
    userId: actor.id,
    action: 'PURCHASE_RECEIVED',
    entityType: 'Purchase',
    entityId: result.purchase.id,
    metadata: {
      purchaseNumber: result.purchase.purchaseNumber,
      supplierId: result.purchase.supplierId,
      itemCount: result.purchase.items.length,
      totalQuantity: totalQty,
      totalAmount: result.purchase.totalAmount,
    },
    req,
  });

  return result;
}

export async function cancelPurchase(id, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.purchase.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError('Purchase invoice not found', 404, { code: 'PURCHASE_NOT_FOUND' });
  }

  if (existing.status === 'RECEIVED') {
    throw new AppError(
      'Received purchase invoices cannot be cancelled. Use a future supplier-return workflow for corrections.',
      400,
      { code: 'CANNOT_CANCEL_RECEIVED_PURCHASE' }
    );
  }

  if (existing.status === 'CANCELLED') {
    throw new AppError('Purchase invoice is already cancelled', 400, {
      code: 'PURCHASE_ALREADY_CANCELLED',
    });
  }

  const updated = await prisma.purchase.update({
    where: { id: existing.id },
    data: {
      status: 'CANCELLED',
      cancelledById: actor.id,
      cancelledAt: new Date(),
    },
    include: PURCHASE_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PURCHASE_CANCELLED',
    entityType: 'Purchase',
    entityId: updated.id,
    metadata: { purchaseNumber: updated.purchaseNumber },
    req,
  });

  return formatPurchase(updated);
}
