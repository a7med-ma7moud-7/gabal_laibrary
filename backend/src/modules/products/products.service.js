import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import { getStockStatus, recordOpeningStock } from '../inventory/inventory.service.js';
import { getDefaultMinStockLevel } from '../settings/settings.service.js';

const PRODUCT_INCLUDE = {
  category: {
    include: {
      parent: {
        select: { id: true, name: true, isActive: true },
      },
    },
  },
};

function formatDecimalString(value) {
  if (value === null || value === undefined) return '0.00';
  const str = typeof value === 'object' && typeof value.toFixed === 'function'
    ? value.toFixed(2)
    : Number.isFinite(Number(value))
      ? Number(value).toFixed(2)
      : String(value);
  return str;
}

function formatProduct(product) {
  const subCategory = product.category
    ? {
        id: product.category.id,
        name: product.category.name,
        isActive: Boolean(product.category.isActive),
      }
    : null;

  const mainCategory = product.category?.parent
    ? {
        id: product.category.parent.id,
        name: product.category.parent.name,
        isActive: Boolean(product.category.parent.isActive),
      }
    : null;

  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode ?? null,
    description: product.description ?? null,
    categoryId: product.categoryId,
    mainCategory,
    subCategory,
    purchasePrice: formatDecimalString(product.purchasePrice),
    averageCost:
      product.averageCost !== null && product.averageCost !== undefined
        ? formatDecimalString(product.averageCost)
        : null,
    sellingPrice: formatDecimalString(product.sellingPrice),
    quantity: product.quantity,
    minStockLevel: product.minStockLevel,
    unit: product.unit,
    stockStatus: getStockStatus({
      quantity: product.quantity,
      minStockLevel: product.minStockLevel,
      isActive: product.isActive,
    }),
    isActive: Boolean(product.isActive),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

async function validateProductSubcategory(prisma, categoryId, mainCategoryId) {
  const subcategory = await prisma.category.findUnique({
    where: { id: categoryId },
    include: {
      parent: true,
    },
  });

  if (!subcategory) {
    throw new AppError('Selected subcategory does not exist', 400, {
      code: 'INVALID_CATEGORY',
    });
  }

  if (subcategory.parentId === null || !subcategory.parent) {
    throw new AppError('Product must be assigned to a subcategory, not a main category', 400, {
      code: 'SUBCATEGORY_REQUIRED',
    });
  }

  if (mainCategoryId && subcategory.parentId !== mainCategoryId) {
    throw new AppError('Selected subcategory does not belong to the selected main category', 400, {
      code: 'CATEGORY_MISMATCH',
    });
  }

  if (!subcategory.isActive) {
    throw new AppError('Selected subcategory is inactive and cannot be used', 400, {
      code: 'CATEGORY_INACTIVE',
    });
  }

  if (!subcategory.parent.isActive) {
    throw new AppError('Selected main category is inactive and cannot be used', 400, {
      code: 'MAIN_CATEGORY_INACTIVE',
    });
  }

  return subcategory;
}

export async function listProducts({
  page = 1,
  limit = 10,
  search,
  mainCategoryId,
  subCategoryId,
  isActive,
  lowStock,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = {
    deletedAt: null,
  };

  if (subCategoryId) {
    where.categoryId = subCategoryId;
  } else if (mainCategoryId) {
    where.category = { parentId: mainCategoryId };
  }

  if (typeof isActive === 'boolean') {
    where.isActive = isActive;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
      { barcode: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Compute summary counts from non-deleted catalog
  const [totalProducts, activeProducts, inactiveProducts, activeStockSnapshot] = await Promise.all([
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { deletedAt: null, isActive: true } }),
    prisma.product.count({ where: { deletedAt: null, isActive: false } }),
    prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      select: { quantity: true, minStockLevel: true },
    }),
  ]);

  const lowStockProducts = activeStockSnapshot.filter(
    (p) => p.quantity <= p.minStockLevel
  ).length;

  const orderBy = { [sortBy]: sortOrder };
  const skip = (page - 1) * limit;

  let items;
  let total;

  if (lowStock === true) {
    // Low stock rule: active products where quantity <= minStockLevel
    const lowStockWhere = { ...where, isActive: true };
    const matched = await prisma.product.findMany({
      where: lowStockWhere,
      include: PRODUCT_INCLUDE,
      orderBy,
    });
    const filteredLow = matched.filter((p) => p.quantity <= p.minStockLevel);
    total = filteredLow.length;
    items = filteredLow.slice(skip, skip + limit).map(formatProduct);
  } else {
    const [countResult, records] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        orderBy,
        skip,
        take: limit,
      }),
    ]);
    total = countResult;
    items = records.map(formatProduct);
  }

  return {
    items,
    summary: {
      totalProducts,
      activeProducts,
      inactiveProducts,
      lowStockProducts,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getProductById(id) {
  const prisma = getPrismaClient();

  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      ...PRODUCT_INCLUDE,
      stockMovements: {
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!product) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  const movements = (product.stockMovements || []).map((m) => ({
    id: m.id,
    type: m.type,
    quantity: m.quantity,
    reference: m.reference ?? null,
    notes: m.notes ?? null,
    createdBy: m.createdBy
      ? {
          id: m.createdBy.id,
          fullName: m.createdBy.fullName,
          username: m.createdBy.username,
        }
      : null,
    createdAt: m.createdAt,
  }));

  const openingStockMovement = movements.find((m) => m.type === 'OPENING_STOCK') || null;

  return {
    ...formatProduct(product),
    openingStockMovement,
    stockMovements: movements,
  };
}

export async function createProduct(data, actor, req) {
  const prisma = getPrismaClient();

  if (data.quantity > 0 && !actor.permissions?.includes('inventory.opening_stock')) {
    throw new AppError('You do not have permission to initialize opening stock', 403, {
      code: 'OPENING_STOCK_FORBIDDEN',
    });
  }

  await validateProductSubcategory(prisma, data.categoryId, data.mainCategoryId);

  const resolvedSku = data.sku ? data.sku.trim() : null;
  if (resolvedSku) {
    const existingSku = await prisma.product.findUnique({ where: { sku: resolvedSku } });
    if (existingSku) {
      throw new AppError('SKU already exists', 409, { code: 'DUPLICATE_SKU' });
    }
  }

  if (data.barcode) {
    const existingBarcode = await prisma.product.findUnique({ where: { barcode: data.barcode } });
    if (existingBarcode) {
      throw new AppError('Barcode already exists', 409, { code: 'DUPLICATE_BARCODE' });
    }
  }

  const resolvedMinStockLevel =
    data.minStockLevel !== undefined ? data.minStockLevel : await getDefaultMinStockLevel();

  const created = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: data.name,
        sku: resolvedSku,
        barcode: data.barcode ?? null,
        description: data.description ?? null,
        categoryId: data.categoryId,
        purchasePrice: data.purchasePrice,
        averageCost: data.quantity > 0 ? data.purchasePrice : null,
        sellingPrice: data.sellingPrice,
        quantity: data.quantity,
        minStockLevel: resolvedMinStockLevel,
        unit: data.unit,
        isActive: data.isActive ?? true,
      },
      include: PRODUCT_INCLUDE,
    });

    if (data.quantity > 0) {
      await recordOpeningStock({
        productId: product.id,
        quantity: data.quantity,
        notes: data.openingStockNotes || 'Initial opening stock on product creation',
        actor,
        tx,
      });
    }

    return product;
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PRODUCT_CREATED',
    entityType: 'Product',
    entityId: created.id,
    metadata: {
      name: created.name,
      sku: created.sku,
      categoryId: created.categoryId,
      openingQuantity: created.quantity,
    },
    req,
  });

  if (created.quantity > 0) {
    await recordAuditLog({
      userId: actor.id,
      action: 'OPENING_STOCK_INITIALIZED',
      entityType: 'StockMovement',
      entityId: created.id,
      metadata: {
        productId: created.id,
        sku: created.sku,
        quantity: created.quantity,
      },
      req,
    });
  }

  return formatProduct(created);
}

export async function updateProduct(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: PRODUCT_INCLUDE,
  });

  if (!existing) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  if (data.sku && data.sku !== existing.sku) {
    const duplicateSku = await prisma.product.findUnique({ where: { sku: data.sku } });
    if (duplicateSku) {
      throw new AppError('SKU already exists', 409, { code: 'DUPLICATE_SKU' });
    }
  }

  if (data.barcode !== undefined && data.barcode !== null && data.barcode !== existing.barcode) {
    const duplicateBarcode = await prisma.product.findUnique({ where: { barcode: data.barcode } });
    if (duplicateBarcode) {
      throw new AppError('Barcode already exists', 409, { code: 'DUPLICATE_BARCODE' });
    }
  }

  if (data.categoryId && data.categoryId !== existing.categoryId) {
    await validateProductSubcategory(prisma, data.categoryId, data.mainCategoryId);
  } else if (data.mainCategoryId && data.mainCategoryId !== existing.category?.parentId) {
    await validateProductSubcategory(prisma, data.categoryId || existing.categoryId, data.mainCategoryId);
  }

  const updated = await prisma.product.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.sku !== undefined ? { sku: data.sku } : {}),
      ...(data.barcode !== undefined ? { barcode: data.barcode } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.purchasePrice !== undefined ? { purchasePrice: data.purchasePrice } : {}),
      ...(data.sellingPrice !== undefined ? { sellingPrice: data.sellingPrice } : {}),
      ...(data.minStockLevel !== undefined ? { minStockLevel: data.minStockLevel } : {}),
      ...(data.unit !== undefined ? { unit: data.unit } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: PRODUCT_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PRODUCT_UPDATED',
    entityType: 'Product',
    entityId: updated.id,
    metadata: {
      updatedFields: Object.keys(data),
      sku: updated.sku,
    },
    req,
  });

  if (data.minStockLevel !== undefined && data.minStockLevel !== existing.minStockLevel) {
    await recordAuditLog({
      userId: actor.id,
      action: 'MINIMUM_STOCK_UPDATED',
      entityType: 'Product',
      entityId: updated.id,
      metadata: {
        sku: updated.sku,
        previousMinStockLevel: existing.minStockLevel,
        newMinStockLevel: updated.minStockLevel,
      },
      req,
    });
  }

  return formatProduct(updated);
}

export async function updateProductStatus(id, isActive, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.product.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  const updated = await prisma.product.update({
    where: { id: existing.id },
    data: { isActive },
    include: PRODUCT_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
    entityType: 'Product',
    entityId: updated.id,
    metadata: { sku: updated.sku, isActive },
    req,
  });

  return formatProduct(updated);
}

export async function deleteProduct(id, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.product.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Product not found', 404, { code: 'PRODUCT_NOT_FOUND' });
  }

  await prisma.product.update({
    where: { id: existing.id },
    data: {
      isActive: false,
      deletedAt: new Date(),
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'PRODUCT_ARCHIVED',
    entityType: 'Product',
    entityId: existing.id,
    metadata: { name: existing.name, sku: existing.sku },
    req,
  });
}
