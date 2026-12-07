import crypto from 'node:crypto';
import { getPrismaClient } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';

const MAX_INT32 = 2147483647;

const INCREASE_MOVEMENT_TYPES = new Set([
  'OPENING_STOCK',
  'STOCK_IN',
  'ADJUSTMENT_IN',
  'PURCHASE_RECEIVED',
  'SALE_RETURN',
]);

// Per-product lock map for test-mode in-memory concurrency serialization
const testProductLocks = new Map();

async function withProductLock(productId, fn) {
  if (!env.isTest) {
    return fn();
  }
  const previous = testProductLocks.get(productId) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  testProductLocks.set(productId, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (testProductLocks.get(productId) === chained) {
      testProductLocks.delete(productId);
    }
  }
}

export function getStockStatus({ quantity, minStockLevel, isActive }) {
  if (!isActive) return 'INACTIVE';
  if (quantity <= 0) return 'OUT_OF_STOCK';
  if (quantity <= minStockLevel) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export function getMovementDirection(movement) {
  if (movement.type === 'REVERSAL') {
    return movement.newQuantity >= movement.previousQuantity ? 'IN' : 'OUT';
  }
  return INCREASE_MOVEMENT_TYPES.has(movement.type) ? 'IN' : 'OUT';
}

function generateAdjustmentNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ADJ-${datePart}-${randomPart}`;
}

function formatMovement(m) {
  return {
    id: m.id,
    productId: m.productId,
    product: m.product
      ? {
          id: m.product.id,
          name: m.product.name,
          sku: m.product.sku,
        }
      : null,
    movementType: m.type,
    type: m.type,
    direction: getMovementDirection(m),
    quantity: m.quantity,
    previousQuantity: m.previousQuantity,
    newQuantity: m.newQuantity,
    reason: m.reason ?? null,
    reference: m.reference ?? null,
    referenceType: m.referenceType ?? null,
    referenceId: m.referenceId ?? null,
    notes: m.notes ?? null,
    createdBy: m.createdBy
      ? {
          id: m.createdBy.id,
          fullName: m.createdBy.fullName,
          username: m.createdBy.username,
        }
      : null,
    createdAt: m.createdAt,
  };
}

function formatAdjustment(a) {
  return {
    id: a.id,
    adjustmentNumber: a.adjustmentNumber,
    productId: a.productId,
    product: a.product
      ? {
          id: a.product.id,
          name: a.product.name,
          sku: a.product.sku,
          quantity: a.product.quantity,
        }
      : null,
    adjustmentType: a.adjustmentType,
    quantity: a.quantity,
    reason: a.reason,
    notes: a.notes ?? null,
    status: a.status,
    previousQuantity: a.previousQuantity,
    newQuantity: a.newQuantity,
    movementId: a.movementId ?? null,
    reversedByAdjustmentId: a.reversedByAdjustmentId ?? null,
    createdBy: a.createdBy
      ? {
          id: a.createdBy.id,
          fullName: a.createdBy.fullName,
          username: a.createdBy.username,
        }
      : null,
    approvedBy: a.approvedBy
      ? {
          id: a.approvedBy.id,
          fullName: a.approvedBy.fullName,
          username: a.approvedBy.username,
        }
      : null,
    createdAt: a.createdAt,
    approvedAt: a.approvedAt ?? null,
    updatedAt: a.updatedAt,
  };
}

async function lockAndLoadProduct(tx, productId) {
  // On PostgreSQL, acquire row-level FOR UPDATE lock to serialize concurrent stock mutations
  if (!env.isTest && typeof tx.$queryRaw === 'function') {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE`;
  }

  const product = await tx.product.findFirst({
    where: { id: productId, deletedAt: null },
  });

  if (!product) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  if (!product.isActive) {
    throw new AppError('Cannot modify stock of an inactive product', 400, {
      code: 'PRODUCT_INACTIVE',
    });
  }

  return product;
}

function assertValidMovementQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > MAX_INT32) {
    throw new AppError('Movement quantity must be a positive integer', 400, {
      code: 'INVALID_QUANTITY',
    });
  }
}

function assertActor(actor) {
  if (!actor?.id) {
    throw new AppError('Authenticated actor is required for stock operations', 401, {
      code: 'AUTHENTICATION_REQUIRED',
    });
  }
}

export async function getStockBalance(productId, tx = getPrismaClient()) {
  const product = await tx.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true, quantity: true, minStockLevel: true, isActive: true },
  });

  if (!product) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  return {
    productId: product.id,
    quantity: product.quantity,
    minStockLevel: product.minStockLevel,
    stockStatus: getStockStatus(product),
  };
}

export async function recordOpeningStock({ productId, quantity, notes = null, actor, tx }) {
  assertActor(actor);

  if (quantity === 0) {
    return null;
  }

  assertValidMovementQuantity(quantity);
  const client = tx || getPrismaClient();

  const existingOpening = await client.stockMovement.findFirst({
    where: { productId, type: 'OPENING_STOCK' },
  });

  if (existingOpening) {
    return formatMovement(existingOpening);
  }

  const movement = await client.stockMovement.create({
    data: {
      productId,
      type: 'OPENING_STOCK',
      quantity,
      previousQuantity: 0,
      newQuantity: quantity,
      reason: 'INITIAL_COUNT',
      reference: 'OPENING_STOCK',
      referenceType: 'OPENING_STOCK',
      referenceId: productId,
      notes: notes || 'Initial opening stock on product creation',
      createdById: actor.id,
    },
  });

  return formatMovement(movement);
}

export async function increaseStock({
  productId,
  quantity,
  movementType = 'STOCK_IN',
  reason = 'OTHER',
  reference = null,
  referenceType = null,
  referenceId = null,
  notes = null,
  idempotencyKey = null,
  actor,
  tx = null,
  req = null,
}) {
  assertActor(actor);
  assertValidMovementQuantity(quantity);

  const execute = async (db) => {
    if (idempotencyKey) {
      const existing = await db.stockMovement.findUnique({
        where: { idempotencyKey },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });
      if (existing) {
        return { movement: formatMovement(existing), duplicate: true };
      }
    }

    const product = await lockAndLoadProduct(db, productId);
    const previousQuantity = product.quantity;
    const newQuantity = previousQuantity + quantity;

    if (newQuantity > MAX_INT32) {
      throw new AppError('Resulting stock quantity exceeds supported limit', 400, {
        code: 'QUANTITY_OVERFLOW',
      });
    }

    await db.product.update({
      where: { id: product.id },
      data: { quantity: newQuantity },
    });

    const movement = await db.stockMovement.create({
      data: {
        productId: product.id,
        type: movementType,
        quantity,
        previousQuantity,
        newQuantity,
        reason,
        reference,
        referenceType,
        referenceId,
        notes,
        idempotencyKey,
        createdById: actor.id,
      },
      include: {
        product: { select: { id: true, name: true, sku: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
      },
    });

    return { movement: formatMovement(movement), duplicate: false };
  };

  const result = tx
    ? await execute(tx)
    : await withProductLock(productId, () => getPrismaClient().$transaction((t) => execute(t)));

  if (!result.duplicate) {
    await recordAuditLog({
      userId: actor.id,
      action: 'STOCK_INCREASED',
      entityType: 'StockMovement',
      entityId: result.movement.id,
      metadata: {
        productId,
        movementType,
        quantity,
        previousQuantity: result.movement.previousQuantity,
        newQuantity: result.movement.newQuantity,
        reason,
      },
      req,
    });
  }

  return result.movement;
}

export async function decreaseStock({
  productId,
  quantity,
  movementType = 'STOCK_OUT',
  reason = 'OTHER',
  reference = null,
  referenceType = null,
  referenceId = null,
  notes = null,
  idempotencyKey = null,
  actor,
  tx = null,
  req = null,
}) {
  assertActor(actor);
  assertValidMovementQuantity(quantity);

  const execute = async (db) => {
    if (idempotencyKey) {
      const existing = await db.stockMovement.findUnique({
        where: { idempotencyKey },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });
      if (existing) {
        return { movement: formatMovement(existing), duplicate: true };
      }
    }

    const product = await lockAndLoadProduct(db, productId);
    const previousQuantity = product.quantity;

    if (quantity > previousQuantity) {
      throw new AppError(
        `Insufficient stock. Available quantity is ${previousQuantity}, requested decrease is ${quantity}.`,
        400,
        { code: 'INSUFFICIENT_STOCK' }
      );
    }

    const newQuantity = previousQuantity - quantity;

    await db.product.update({
      where: { id: product.id },
      data: { quantity: newQuantity },
    });

    const movement = await db.stockMovement.create({
      data: {
        productId: product.id,
        type: movementType,
        quantity,
        previousQuantity,
        newQuantity,
        reason,
        reference,
        referenceType,
        referenceId,
        notes,
        idempotencyKey,
        createdById: actor.id,
      },
      include: {
        product: { select: { id: true, name: true, sku: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
      },
    });

    return { movement: formatMovement(movement), duplicate: false };
  };

  const result = tx
    ? await execute(tx)
    : await withProductLock(productId, () => getPrismaClient().$transaction((t) => execute(t)));

  if (!result.duplicate) {
    await recordAuditLog({
      userId: actor.id,
      action: 'STOCK_DECREASED',
      entityType: 'StockMovement',
      entityId: result.movement.id,
      metadata: {
        productId,
        movementType,
        quantity,
        previousQuantity: result.movement.previousQuantity,
        newQuantity: result.movement.newQuantity,
        reason,
      },
      req,
    });
  }

  return result.movement;
}

function resolveAdjustmentMovementType(adjustmentType, reason) {
  if (adjustmentType === 'INCREASE') {
    return 'ADJUSTMENT_IN';
  }
  if (reason === 'DAMAGED') return 'DAMAGED';
  if (reason === 'LOST') return 'LOST';
  return 'ADJUSTMENT_OUT';
}

export async function createAdjustment(
  { productId, adjustmentType, quantity, reason, notes = null, idempotencyKey = null },
  actor,
  req
) {
  assertActor(actor);
  assertValidMovementQuantity(quantity);

  const prisma = getPrismaClient();

  const result = await withProductLock(productId, () =>
    prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existingAdj = await tx.stockAdjustment.findUnique({
          where: { idempotencyKey },
          include: {
            product: { select: { id: true, name: true, sku: true, quantity: true } },
            createdBy: { select: { id: true, fullName: true, username: true } },
            approvedBy: { select: { id: true, fullName: true, username: true } },
          },
        });
        if (existingAdj) {
          return { adjustment: formatAdjustment(existingAdj), duplicate: true };
        }
      }

      const adjustmentNumber = generateAdjustmentNumber();
      const movementType = resolveAdjustmentMovementType(adjustmentType, reason);

      const movement =
        adjustmentType === 'INCREASE'
          ? await increaseStock({
              productId,
              quantity,
              movementType,
              reason,
              reference: adjustmentNumber,
              referenceType: 'STOCK_ADJUSTMENT',
              notes,
              actor,
              tx,
              req,
            })
          : await decreaseStock({
              productId,
              quantity,
              movementType,
              reason,
              reference: adjustmentNumber,
              referenceType: 'STOCK_ADJUSTMENT',
              notes,
              actor,
              tx,
              req,
            });

      const now = new Date();
      const adjustment = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber,
          productId,
          adjustmentType,
          quantity,
          reason,
          notes,
          status: 'COMPLETED',
          previousQuantity: movement.previousQuantity,
          newQuantity: movement.newQuantity,
          movementId: movement.id,
          idempotencyKey,
          createdById: actor.id,
          approvedById: actor.id,
          approvedAt: now,
        },
        include: {
          product: { select: { id: true, name: true, sku: true, quantity: true } },
          createdBy: { select: { id: true, fullName: true, username: true } },
          approvedBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.stockMovement.update({
        where: { id: movement.id },
        data: { referenceId: adjustment.id },
      });

      return { adjustment: formatAdjustment(adjustment), duplicate: false };
    })
  );

  if (!result.duplicate) {
    await recordAuditLog({
      userId: actor.id,
      action: 'STOCK_ADJUSTMENT_COMPLETED',
      entityType: 'StockAdjustment',
      entityId: result.adjustment.id,
      metadata: {
        adjustmentNumber: result.adjustment.adjustmentNumber,
        productId,
        adjustmentType,
        quantity,
        previousQuantity: result.adjustment.previousQuantity,
        newQuantity: result.adjustment.newQuantity,
        reason,
      },
      req,
    });
  }

  return result.adjustment;
}

export async function reverseAdjustment(adjustmentId, { notes = null, idempotencyKey = null }, actor, req) {
  assertActor(actor);
  const prisma = getPrismaClient();

  const original = await prisma.stockAdjustment.findUnique({
    where: { id: adjustmentId },
  });

  if (!original) {
    throw new AppError('Stock adjustment not found', 404, { code: 'ADJUSTMENT_NOT_FOUND' });
  }

  if (original.status !== 'COMPLETED') {
    throw new AppError('Only completed adjustments can be reversed', 400, {
      code: 'ADJUSTMENT_NOT_REVERSIBLE',
    });
  }

  if (original.reversedByAdjustmentId) {
    throw new AppError('This adjustment has already been reversed', 400, {
      code: 'ADJUSTMENT_ALREADY_REVERSED',
    });
  }

  const compensatingType = original.adjustmentType === 'INCREASE' ? 'DECREASE' : 'INCREASE';

  const result = await withProductLock(original.productId, () =>
    prisma.$transaction(async (tx) => {
      if (idempotencyKey) {
        const existingRev = await tx.stockAdjustment.findUnique({
          where: { idempotencyKey },
          include: {
            product: { select: { id: true, name: true, sku: true, quantity: true } },
            createdBy: { select: { id: true, fullName: true, username: true } },
            approvedBy: { select: { id: true, fullName: true, username: true } },
          },
        });
        if (existingRev) {
          return { adjustment: formatAdjustment(existingRev), duplicate: true };
        }
      }

      const freshOriginal = await tx.stockAdjustment.findUnique({ where: { id: adjustmentId } });
      if (freshOriginal.reversedByAdjustmentId) {
        throw new AppError('This adjustment has already been reversed', 400, {
          code: 'ADJUSTMENT_ALREADY_REVERSED',
        });
      }

      const adjustmentNumber = generateAdjustmentNumber();
      const reversalNote =
        notes || `Compensating reversal of adjustment ${freshOriginal.adjustmentNumber}`;

      const movement =
        compensatingType === 'INCREASE'
          ? await increaseStock({
              productId: freshOriginal.productId,
              quantity: freshOriginal.quantity,
              movementType: 'REVERSAL',
              reason: 'DATA_CORRECTION',
              reference: adjustmentNumber,
              referenceType: 'STOCK_ADJUSTMENT_REVERSAL',
              referenceId: freshOriginal.id,
              notes: reversalNote,
              actor,
              tx,
              req,
            })
          : await decreaseStock({
              productId: freshOriginal.productId,
              quantity: freshOriginal.quantity,
              movementType: 'REVERSAL',
              reason: 'DATA_CORRECTION',
              reference: adjustmentNumber,
              referenceType: 'STOCK_ADJUSTMENT_REVERSAL',
              referenceId: freshOriginal.id,
              notes: reversalNote,
              actor,
              tx,
              req,
            });

      const now = new Date();
      const compensating = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber,
          productId: freshOriginal.productId,
          adjustmentType: compensatingType,
          quantity: freshOriginal.quantity,
          reason: 'DATA_CORRECTION',
          notes: reversalNote,
          status: 'COMPLETED',
          previousQuantity: movement.previousQuantity,
          newQuantity: movement.newQuantity,
          movementId: movement.id,
          idempotencyKey,
          createdById: actor.id,
          approvedById: actor.id,
          approvedAt: now,
        },
        include: {
          product: { select: { id: true, name: true, sku: true, quantity: true } },
          createdBy: { select: { id: true, fullName: true, username: true } },
          approvedBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.stockAdjustment.update({
        where: { id: freshOriginal.id },
        data: { reversedByAdjustmentId: compensating.id },
      });

      return { adjustment: formatAdjustment(compensating), duplicate: false };
    })
  );

  if (!result.duplicate) {
    await recordAuditLog({
      userId: actor.id,
      action: 'STOCK_ADJUSTMENT_REVERSED',
      entityType: 'StockAdjustment',
      entityId: original.id,
      metadata: {
        originalAdjustmentNumber: original.adjustmentNumber,
        compensatingAdjustmentId: result.adjustment.id,
        compensatingAdjustmentNumber: result.adjustment.adjustmentNumber,
        productId: original.productId,
        quantity: original.quantity,
      },
      req,
    });
  }

  return result.adjustment;
}

export async function getInventoryOverview() {
  const prisma = getPrismaClient();

  const activeProducts = await prisma.product.findMany({
    where: { deletedAt: null, isActive: true },
    select: { quantity: true, minStockLevel: true },
  });

  let totalStockUnits = 0;
  let lowStockProducts = 0;
  let outOfStockProducts = 0;

  for (const p of activeProducts) {
    totalStockUnits += p.quantity;
    if (p.quantity === 0) {
      outOfStockProducts += 1;
    } else if (p.quantity <= p.minStockLevel) {
      lowStockProducts += 1;
    }
  }

  return {
    totalActiveProducts: activeProducts.length,
    totalStockUnits,
    lowStockProducts,
    outOfStockProducts,
  };
}

export async function listInventoryProducts({
  page = 1,
  limit = 10,
  search,
  mainCategoryId,
  subCategoryId,
  stockStatus,
  isActive,
  sortBy = 'updatedAt',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = { deletedAt: null };

  if (subCategoryId) {
    where.categoryId = subCategoryId;
  } else if (mainCategoryId) {
    where.category = { parentId: mainCategoryId };
  }

  if (stockStatus === 'INACTIVE') {
    where.isActive = false;
  } else if (stockStatus) {
    where.isActive = true;
  } else if (typeof isActive === 'boolean') {
    where.isActive = isActive;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
      { barcode: { contains: search, mode: 'insensitive' } },
    ];
  }

  const orderBy = { [sortBy]: sortOrder };
  const skip = (page - 1) * limit;

  const records = await prisma.product.findMany({
    where,
    include: {
      category: {
        include: {
          parent: { select: { id: true, name: true } },
        },
      },
      stockMovements: {
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy,
  });

  const mapped = records.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode ?? null,
    mainCategory: p.category?.parent
      ? { id: p.category.parent.id, name: p.category.parent.name }
      : null,
    subCategory: p.category ? { id: p.category.id, name: p.category.name } : null,
    quantity: p.quantity,
    minStockLevel: p.minStockLevel,
    unit: p.unit,
    isActive: Boolean(p.isActive),
    stockStatus: getStockStatus(p),
    lastMovementAt: p.stockMovements?.[0]?.createdAt ?? null,
    updatedAt: p.updatedAt,
  }));

  const filtered = stockStatus ? mapped.filter((item) => item.stockStatus === stockStatus) : mapped;
  const total = filtered.length;
  const items = filtered.slice(skip, skip + limit);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listStockMovements({
  page = 1,
  limit = 15,
  search,
  productId,
  movementType,
  reason,
  createdById,
  fromDate,
  toDate,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = {};
  if (productId) where.productId = productId;
  if (movementType) where.type = movementType;
  if (reason) where.reason = reason;
  if (createdById) where.createdById = createdById;

  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  if (search) {
    where.OR = [
      { product: { name: { contains: search, mode: 'insensitive' } } },
      { product: { sku: { contains: search, mode: 'insensitive' } } },
      { reference: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [total, records] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
      },
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatMovement),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getStockMovementById(id) {
  const prisma = getPrismaClient();
  const movement = await prisma.stockMovement.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, sku: true } },
      createdBy: { select: { id: true, fullName: true, username: true } },
    },
  });

  if (!movement) {
    throw new AppError('Stock movement not found', 404, { code: 'MOVEMENT_NOT_FOUND' });
  }

  return formatMovement(movement);
}

export async function listStockAdjustments({
  page = 1,
  limit = 15,
  search,
  productId,
  adjustmentType,
  reason,
  status,
  fromDate,
  toDate,
}) {
  const prisma = getPrismaClient();

  const where = {};
  if (productId) where.productId = productId;
  if (adjustmentType) where.adjustmentType = adjustmentType;
  if (reason) where.reason = reason;
  if (status) where.status = status;

  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  if (search) {
    where.OR = [
      { adjustmentNumber: { contains: search, mode: 'insensitive' } },
      { product: { name: { contains: search, mode: 'insensitive' } } },
      { product: { sku: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    prisma.stockAdjustment.count({ where }),
    prisma.stockAdjustment.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true, quantity: true } },
        createdBy: { select: { id: true, fullName: true, username: true } },
        approvedBy: { select: { id: true, fullName: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatAdjustment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getStockAdjustmentById(id) {
  const prisma = getPrismaClient();
  const adjustment = await prisma.stockAdjustment.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, sku: true, quantity: true } },
      createdBy: { select: { id: true, fullName: true, username: true } },
      approvedBy: { select: { id: true, fullName: true, username: true } },
    },
  });

  if (!adjustment) {
    throw new AppError('Stock adjustment not found', 404, { code: 'ADJUSTMENT_NOT_FOUND' });
  }

  return formatAdjustment(adjustment);
}
