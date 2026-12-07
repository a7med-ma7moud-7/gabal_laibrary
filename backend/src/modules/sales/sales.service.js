import { getPrismaClient } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import { centsToDecimalString, formatDecimalValue, toCents } from '../../utils/money.js';
import { generateSaleNumber } from '../../utils/sequence.js';
import { decreaseStock, increaseStock } from '../inventory/inventory.service.js';

// Test-mode locks for concurrent checkout / cancellation serialization
const testLocks = new Map();

async function withOrderedLocks(keys, fn) {
  if (!env.isTest) {
    return fn();
  }
  const uniqueSorted = [...new Set(keys)].sort();
  const releases = [];

  for (const key of uniqueSorted) {
    const prev = testLocks.get(key) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => current);
    testLocks.set(key, chained);
    await prev;
    releases.push(() => {
      release();
      if (testLocks.get(key) === chained) testLocks.delete(key);
    });
  }

  try {
    return await fn();
  } finally {
    for (const rel of releases.reverse()) rel();
  }
}

const SALE_INCLUDE = {
  cashier: { select: { id: true, fullName: true, username: true } },
  cancelledBy: { select: { id: true, fullName: true, username: true } },
  items: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'asc' } },
};

function formatSale(sale, { includeCost = false } = {}) {
  return {
    id: sale.id,
    saleNumber: sale.saleNumber,
    status: sale.status,
    saleDate: sale.saleDate,
    subtotal: formatDecimalValue(sale.subtotal),
    itemDiscountTotal: formatDecimalValue(sale.itemDiscountTotal),
    invoiceDiscount: formatDecimalValue(sale.invoiceDiscount),
    discountAmount: formatDecimalValue(sale.discountAmount),
    totalAmount: formatDecimalValue(sale.totalAmount),
    ...(includeCost ? { totalCost: formatDecimalValue(sale.totalCost) } : {}),
    amountReceived: formatDecimalValue(sale.amountReceived),
    changeAmount: formatDecimalValue(sale.changeAmount),
    paymentMethod: sale.paymentMethod,
    cashier: sale.cashier || null,
    cancelledBy: sale.cancelledBy || null,
    cancelledAt: sale.cancelledAt ?? null,
    cancellationReason: sale.cancellationReason ?? null,
    items: (sale.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot,
      skuSnapshot: item.skuSnapshot ?? null,
      quantity: item.quantity,
      unitPrice: formatDecimalValue(item.unitPrice),
      lineSubtotal: formatDecimalValue(item.lineSubtotal),
      lineDiscount: formatDecimalValue(item.lineDiscount),
      lineTotal: formatDecimalValue(item.lineTotal),
      ...(includeCost
        ? {
            unitCostSnapshot: formatDecimalValue(item.unitCostSnapshot),
            lineCostTotal: formatDecimalValue(item.lineCostTotal),
          }
        : {}),
    })),
    payments: (sale.payments || []).map((p) => ({
      id: p.id,
      method: p.method,
      amount: formatDecimalValue(p.amount),
      createdAt: p.createdAt,
    })),
    createdAt: sale.createdAt,
    updatedAt: sale.updatedAt,
  };
}

export async function searchPosProducts({
  page = 1,
  limit = 24,
  search,
  categoryId,
  subcategoryId,
}) {
  const prisma = getPrismaClient();

  const where = {
    deletedAt: null,
    isActive: true,
    category: {
      isActive: true,
      ...(categoryId && !subcategoryId ? { parentId: categoryId } : {}),
    },
  };

  if (subcategoryId) {
    where.categoryId = subcategoryId;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
      { barcode: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true, isActive: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
      skip,
      take: limit,
    }),
  ]);

  const activeHierarchyItems = records
    .filter((p) => !p.category?.parent || p.category.parent.isActive)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode ?? null,
      sellingPrice: formatDecimalValue(p.sellingPrice),
      quantity: p.quantity,
      unit: p.unit,
      mainCategory: p.category?.parent
        ? { id: p.category.parent.id, name: p.category.parent.name }
        : null,
      subCategory: p.category ? { id: p.category.id, name: p.category.name } : null,
    }));

  return {
    items: activeHierarchyItems,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function checkoutSale(data, actor, req) {
  const prisma = getPrismaClient();
  const canApplyDiscount = Boolean(actor.permissions?.includes('pos.discount.apply'));
  const includeCost = Boolean(actor.permissions?.includes('sales.cost.view'));

  // Validate duplicate product lines in payload
  const seenIds = new Set();
  for (const item of data.items) {
    if (seenIds.has(item.productId)) {
      throw new AppError('Duplicate product lines in cart are not allowed', 400, {
        code: 'DUPLICATE_CART_PRODUCT',
      });
    }
    seenIds.add(item.productId);
  }

  // Enforce discount permission
  const invoiceDiscountCents = toCents(data.invoiceDiscount || '0.00');
  const hasAnyDiscount =
    invoiceDiscountCents > 0n || data.items.some((i) => toCents(i.lineDiscount || '0.00') > 0n);

  if (hasAnyDiscount && !canApplyDiscount) {
    throw new AppError('You do not have permission to apply discounts', 403, {
      code: 'DISCOUNT_NOT_AUTHORIZED',
    });
  }

  const lockKeys = [
    ...(data.idempotencyKey ? [`idem:${data.idempotencyKey}`] : []),
    ...[...seenIds].map((pid) => `prod:${pid}`),
  ];

  const result = await withOrderedLocks(lockKeys, () =>
    prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.sale.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: SALE_INCLUDE,
        });
        if (existing) {
          return { sale: formatSale(existing, { includeCost }), duplicate: true };
        }
      }

      // Sort product IDs deterministically to prevent deadlocks under concurrent checkouts
      const sortedItems = [...data.items].sort((a, b) => a.productId.localeCompare(b.productId));

      const products = await tx.product.findMany({
        where: { id: { in: sortedItems.map((i) => i.productId) }, deletedAt: null },
        include: {
          category: { include: { parent: true } },
        },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let subtotalCents = 0n;
      let itemDiscountTotalCents = 0n;
      let totalCostCents = 0n;
      const preparedItems = [];

      for (const item of sortedItems) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new AppError(`Product not found: ${item.productId}`, 404, {
            code: 'PRODUCT_NOT_FOUND',
          });
        }

        if (!product.isActive) {
          throw new AppError(`Product "${product.name}" is inactive and cannot be sold`, 400, {
            code: 'PRODUCT_INACTIVE',
          });
        }

        if (
          !product.category?.isActive ||
          (product.category.parent && !product.category.parent.isActive)
        ) {
          throw new AppError(`Category for "${product.name}" is inactive`, 400, {
            code: 'CATEGORY_INACTIVE',
          });
        }

        if (product.quantity <= 0 || item.quantity > product.quantity) {
          throw new AppError(
            `Insufficient stock for "${product.name}". Available: ${product.quantity}, requested: ${item.quantity}.`,
            400,
            {
              code: 'INSUFFICIENT_STOCK',
              details: {
                productId: product.id,
                productName: product.name,
                availableQuantity: product.quantity,
                requestedQuantity: item.quantity,
              },
            }
          );
        }

        if (product.averageCost === null || product.averageCost === undefined) {
          throw new AppError(
            `Product "${product.name}" does not have a valid weighted average cost configured`,
            400,
            { code: 'MISSING_AVERAGE_COST' }
          );
        }

        const unitPriceCents = toCents(product.sellingPrice);
        if (unitPriceCents < 0n) {
          throw new AppError(`Invalid selling price for "${product.name}"`, 400, {
            code: 'INVALID_SELLING_PRICE',
          });
        }

        const unitCostCents = toCents(product.averageCost);
        const lineSubtotalCents = BigInt(item.quantity) * unitPriceCents;
        const lineDiscountCents = toCents(item.lineDiscount || '0.00');

        if (lineDiscountCents > lineSubtotalCents) {
          throw new AppError(
            `Item discount for "${product.name}" cannot exceed the item subtotal`,
            400,
            { code: 'DISCOUNT_EXCEEDS_SUBTOTAL' }
          );
        }

        const lineTotalCents = lineSubtotalCents - lineDiscountCents;
        const lineCostTotalCents = BigInt(item.quantity) * unitCostCents;

        subtotalCents += lineSubtotalCents;
        itemDiscountTotalCents += lineDiscountCents;
        totalCostCents += lineCostTotalCents;

        preparedItems.push({
          productId: product.id,
          productNameSnapshot: product.name,
          skuSnapshot: product.sku,
          quantity: item.quantity,
          unitPrice: centsToDecimalString(unitPriceCents),
          unitCostSnapshot: centsToDecimalString(unitCostCents),
          lineSubtotal: centsToDecimalString(lineSubtotalCents),
          lineDiscount: centsToDecimalString(lineDiscountCents),
          lineTotal: centsToDecimalString(lineTotalCents),
          lineCostTotal: centsToDecimalString(lineCostTotalCents),
        });
      }

      const subtotalAfterItemDiscounts = subtotalCents - itemDiscountTotalCents;
      if (invoiceDiscountCents > subtotalAfterItemDiscounts) {
        throw new AppError('Invoice discount cannot exceed the remaining subtotal', 400, {
          code: 'DISCOUNT_EXCEEDS_SUBTOTAL',
        });
      }

      const discountAmountCents = itemDiscountTotalCents + invoiceDiscountCents;
      const totalAmountCents = subtotalAfterItemDiscounts - invoiceDiscountCents;

      if (totalAmountCents <= 0n) {
        throw new AppError('Final sale total must be greater than zero', 400, {
          code: 'ZERO_VALUE_SALE_NOT_ALLOWED',
        });
      }

      const amountReceivedCents = toCents(data.amountReceived);
      if (amountReceivedCents < totalAmountCents) {
        throw new AppError('Amount received is less than the final sale total', 400, {
          code: 'INSUFFICIENT_CASH',
        });
      }

      const changeAmountCents = amountReceivedCents - totalAmountCents;
      const saleNumber = await generateSaleNumber(tx);

      const sale = await tx.sale.create({
        data: {
          saleNumber,
          status: 'COMPLETED',
          saleDate: new Date(),
          subtotal: centsToDecimalString(subtotalCents),
          itemDiscountTotal: centsToDecimalString(itemDiscountTotalCents),
          invoiceDiscount: centsToDecimalString(invoiceDiscountCents),
          discountAmount: centsToDecimalString(discountAmountCents),
          totalAmount: centsToDecimalString(totalAmountCents),
          totalCost: centsToDecimalString(totalCostCents),
          amountReceived: centsToDecimalString(amountReceivedCents),
          changeAmount: centsToDecimalString(changeAmountCents),
          paymentMethod: 'CASH',
          idempotencyKey: data.idempotencyKey ?? null,
          cashierId: actor.id,
        },
      });

      for (const item of preparedItems) {
        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            ...item,
          },
        });

        await decreaseStock({
          productId: item.productId,
          quantity: item.quantity,
          movementType: 'SALE',
          reason: 'OTHER',
          reference: saleNumber,
          referenceType: 'SALE',
          referenceId: sale.id,
          notes: `POS cash sale ${saleNumber}`,
          actor,
          tx,
          req,
        });
      }

      await tx.salePayment.create({
        data: {
          saleId: sale.id,
          method: 'CASH',
          amount: centsToDecimalString(amountReceivedCents),
          createdById: actor.id,
        },
      });

      const hydrated = await tx.sale.findUnique({
        where: { id: sale.id },
        include: SALE_INCLUDE,
      });

      return { sale: formatSale(hydrated, { includeCost }), duplicate: false };
    })
  );

  if (!result.duplicate) {
    await recordAuditLog({
      userId: actor.id,
      action: 'SALE_COMPLETED',
      entityType: 'Sale',
      entityId: result.sale.id,
      metadata: {
        saleNumber: result.sale.saleNumber,
        itemCount: result.sale.items.length,
        totalAmount: result.sale.totalAmount,
        paymentMethod: 'CASH',
      },
      req,
    });
  }

  return result.sale;
}

export async function listSales(
  { page = 1, limit = 10, search, cashierId, status, fromDate, toDate, sortBy = 'saleDate', sortOrder = 'desc' },
  actor
) {
  const prisma = getPrismaClient();
  const includeCost = Boolean(actor.permissions?.includes('sales.cost.view'));

  const where = {};
  if (cashierId) where.cashierId = cashierId;
  if (status) where.status = status;

  if (fromDate || toDate) {
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      throw new AppError('Start date cannot be after end date', 400, {
        code: 'INVALID_DATE_RANGE',
      });
    }
    where.saleDate = {};
    if (fromDate) where.saleDate.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.saleDate.lte = end;
    }
  }

  if (search) {
    where.OR = [{ saleNumber: { contains: search, mode: 'insensitive' } }];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [total, records] = await Promise.all([
    prisma.sale.count({ where }),
    prisma.sale.findMany({
      where,
      include: SALE_INCLUDE,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map((s) => formatSale(s, { includeCost })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getSalesSummary({ cashierId, fromDate, toDate }) {
  const prisma = getPrismaClient();

  const where = {};
  if (cashierId) where.cashierId = cashierId;

  if (fromDate || toDate) {
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      throw new AppError('Start date cannot be after end date', 400, {
        code: 'INVALID_DATE_RANGE',
      });
    }
    where.saleDate = {};
    if (fromDate) where.saleDate.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (toDate.length <= 10) end.setHours(23, 59, 59, 999);
      where.saleDate.lte = end;
    }
  }

  const records = await prisma.sale.findMany({
    where,
    select: { status: true, totalAmount: true },
  });

  let completedSalesCount = 0;
  let cancelledSalesCount = 0;
  let revenueCents = 0n;

  for (const r of records) {
    if (r.status === 'COMPLETED') {
      completedSalesCount += 1;
      revenueCents += toCents(r.totalAmount);
    } else if (r.status === 'CANCELLED') {
      cancelledSalesCount += 1;
    }
  }

  const avgCents =
    completedSalesCount > 0
      ? (revenueCents + BigInt(completedSalesCount) / 2n) / BigInt(completedSalesCount)
      : 0n;

  return {
    completedSalesCount,
    completedSalesRevenue: centsToDecimalString(revenueCents),
    averageSaleValue: centsToDecimalString(avgCents),
    cancelledSalesCount,
  };
}

export async function getSaleById(id, actor) {
  const prisma = getPrismaClient();
  const includeCost = Boolean(actor.permissions?.includes('sales.cost.view'));

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: SALE_INCLUDE,
  });

  if (!sale) {
    throw new AppError('Sale invoice not found', 404, { code: 'SALE_NOT_FOUND' });
  }

  return formatSale(sale, { includeCost });
}

export async function getSaleReceipt(id) {
  const prisma = getPrismaClient();
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: SALE_INCLUDE,
  });

  if (!sale) {
    throw new AppError('Sale invoice not found', 404, { code: 'SALE_NOT_FOUND' });
  }

  // Receipts NEVER expose COGS or unit costs
  return formatSale(sale, { includeCost: false });
}

export async function cancelSale(id, { cancellationReason }, actor, req) {
  const prisma = getPrismaClient();
  const includeCost = Boolean(actor.permissions?.includes('sales.cost.view'));

  const cancelled = await withOrderedLocks([`sale:${id}`], () =>
    prisma.$transaction(async (tx) => {
      if (!env.isTest && typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${id} FOR UPDATE`;
      }

      const sale = await tx.sale.findUnique({
        where: { id },
        include: SALE_INCLUDE,
      });

      if (!sale) {
        throw new AppError('Sale invoice not found', 404, { code: 'SALE_NOT_FOUND' });
      }

      if (sale.status === 'CANCELLED') {
        throw new AppError('This sale has already been cancelled', 400, {
          code: 'SALE_ALREADY_CANCELLED',
        });
      }

      const now = new Date();
      const transition = await tx.sale.updateMany({
        where: { id: sale.id, status: 'COMPLETED' },
        data: {
          status: 'CANCELLED',
          cancelledById: actor.id,
          cancelledAt: now,
          cancellationReason,
        },
      });

      if (transition.count !== 1) {
        throw new AppError('This sale has already been cancelled', 400, {
          code: 'SALE_ALREADY_CANCELLED',
        });
      }

      // Restore sold quantities via centralized Inventory Service (SALE_RETURN)
      // Weighted average cost is preserved untouched to maintain historical cost integrity
      for (const item of sale.items) {
        await increaseStock({
          productId: item.productId,
          quantity: item.quantity,
          movementType: 'SALE_RETURN',
          reason: 'OTHER',
          reference: sale.saleNumber,
          referenceType: 'SALE_CANCELLATION',
          referenceId: sale.id,
          notes: `Sale cancellation (${sale.saleNumber}): ${cancellationReason}`,
          actor,
          tx,
          req,
        });
      }

      const updated = await tx.sale.findUnique({
        where: { id: sale.id },
        include: SALE_INCLUDE,
      });

      return formatSale(updated, { includeCost });
    })
  );

  await recordAuditLog({
    userId: actor.id,
    action: 'SALE_CANCELLED',
    entityType: 'Sale',
    entityId: cancelled.id,
    metadata: {
      saleNumber: cancelled.saleNumber,
      cancellationReason,
      restoredItemsCount: cancelled.items.length,
    },
    req,
  });

  return cancelled;
}
