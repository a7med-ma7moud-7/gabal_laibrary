import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';

function formatCategory(cat) {
  const isMain = cat.parentId === null;
  const directProductsCount = cat._count?.products ?? 0;
  const childrenProductsCount = Array.isArray(cat.children)
    ? cat.children.reduce((sum, child) => sum + (child._count?.products ?? 0), 0)
    : 0;

  return {
    id: cat.id,
    name: cat.name,
    description: cat.description ?? null,
    parentId: cat.parentId ?? null,
    parentName: cat.parent?.name ?? null,
    type: isMain ? 'MAIN' : 'SUB',
    isActive: Boolean(cat.isActive),
    sortOrder: cat.sortOrder ?? 0,
    subcategoriesCount: cat._count?.children ?? (Array.isArray(cat.children) ? cat.children.length : 0),
    productsCount: isMain ? directProductsCount + childrenProductsCount : directProductsCount,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
  };
}

async function ensureUniqueNameInParent(prisma, { name, parentId, excludeId = null }) {
  const existing = await prisma.category.findFirst({
    where: {
      parentId: parentId ?? null,
      name: { equals: name, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });

  if (existing) {
    throw new AppError(
      parentId
        ? 'A subcategory with this name already exists under the selected main category'
        : 'A main category with this name already exists',
      409,
      { code: 'DUPLICATE_CATEGORY_NAME' }
    );
  }
}

async function validateParentCategory(prisma, parentId, { requireActive = true } = {}) {
  const parent = await prisma.category.findUnique({ where: { id: parentId } });
  if (!parent) {
    throw new AppError('Selected parent main category does not exist', 400, {
      code: 'PARENT_CATEGORY_NOT_FOUND',
    });
  }

  if (parent.parentId !== null) {
    throw new AppError('A subcategory cannot be assigned as a parent category', 400, {
      code: 'INVALID_CATEGORY_HIERARCHY',
    });
  }

  if (requireActive && !parent.isActive) {
    throw new AppError('Selected parent main category is inactive', 400, {
      code: 'PARENT_CATEGORY_INACTIVE',
    });
  }

  return parent;
}

export async function listCategories({ page = 1, limit = 20, search, type, parentId, isActive }) {
  const prisma = getPrismaClient();

  const where = {};

  if (type === 'main') {
    where.parentId = null;
  } else if (type === 'sub') {
    where.parentId = { not: null };
  }

  if (parentId) {
    where.parentId = parentId;
  }

  if (typeof isActive === 'boolean') {
    where.isActive = isActive;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    prisma.category.count({ where }),
    prisma.category.findMany({
      where,
      include: {
        parent: { select: { id: true, name: true } },
        children: {
          include: {
            _count: {
              select: { products: { where: { deletedAt: null } } },
            },
          },
        },
        _count: {
          select: {
            children: true,
            products: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatCategory),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getCategoryTree({ activeOnly = false } = {}) {
  const prisma = getPrismaClient();

  const mainCategories = await prisma.category.findMany({
    where: {
      parentId: null,
      ...(activeOnly ? { isActive: true } : {}),
    },
    include: {
      children: {
        where: activeOnly ? { isActive: true } : undefined,
        include: {
          _count: {
            select: { products: { where: { deletedAt: null } } },
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      },
      _count: {
        select: { children: true },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });

  return mainCategories.map((main) => {
    const subcategories = (main.children || []).map((sub) => ({
      id: sub.id,
      name: sub.name,
      description: sub.description ?? null,
      parentId: sub.parentId,
      parentName: main.name,
      type: 'SUB',
      isActive: Boolean(sub.isActive),
      sortOrder: sub.sortOrder ?? 0,
      productsCount: sub._count?.products ?? 0,
      createdAt: sub.createdAt,
      updatedAt: sub.updatedAt,
    }));

    const totalProducts = subcategories.reduce((sum, sub) => sum + sub.productsCount, 0);

    return {
      id: main.id,
      name: main.name,
      description: main.description ?? null,
      parentId: null,
      type: 'MAIN',
      isActive: Boolean(main.isActive),
      sortOrder: main.sortOrder ?? 0,
      subcategoriesCount: subcategories.length,
      productsCount: totalProducts,
      subcategories,
      createdAt: main.createdAt,
      updatedAt: main.updatedAt,
    };
  });
}

export async function getCategoryById(id) {
  const prisma = getPrismaClient();

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      parent: { select: { id: true, name: true, isActive: true } },
      children: {
        include: {
          _count: {
            select: { products: { where: { deletedAt: null } } },
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      },
      _count: {
        select: {
          children: true,
          products: { where: { deletedAt: null } },
        },
      },
    },
  });

  if (!category) {
    throw new AppError('Category not found', 404, { code: 'CATEGORY_NOT_FOUND' });
  }

  return {
    ...formatCategory(category),
    subcategories: (category.children || []).map((child) => ({
      id: child.id,
      name: child.name,
      isActive: Boolean(child.isActive),
      sortOrder: child.sortOrder ?? 0,
      productsCount: child._count?.products ?? 0,
    })),
  };
}

export async function createCategory(data, actor, req) {
  const prisma = getPrismaClient();

  const parentId = data.parentId ?? null;
  if (parentId) {
    await validateParentCategory(prisma, parentId, { requireActive: true });
  }

  await ensureUniqueNameInParent(prisma, { name: data.name, parentId });

  const created = await prisma.category.create({
    data: {
      name: data.name,
      description: data.description ?? null,
      parentId,
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive ?? true,
    },
    include: {
      parent: { select: { id: true, name: true } },
      _count: { select: { children: true, products: true } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'CATEGORY_CREATED',
    entityType: 'Category',
    entityId: created.id,
    metadata: {
      name: created.name,
      type: created.parentId ? 'SUB' : 'MAIN',
      parentId: created.parentId,
    },
    req,
  });

  return formatCategory(created);
}

export async function updateCategory(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.category.findUnique({
    where: { id },
    include: {
      parent: { select: { id: true, name: true, isActive: true } },
      _count: { select: { children: true, products: { where: { deletedAt: null } } } },
    },
  });

  if (!existing) {
    throw new AppError('Category not found', 404, { code: 'CATEGORY_NOT_FOUND' });
  }

  const nextParentId = data.parentId !== undefined ? data.parentId : existing.parentId;
  const nextName = data.name !== undefined ? data.name : existing.name;

  // Hierarchy rules
  if (nextParentId === existing.id) {
    throw new AppError('A category cannot be its own parent', 400, {
      code: 'SELF_PARENT_FORBIDDEN',
    });
  }

  // Main category cannot be converted into a subcategory
  if (existing.parentId === null && nextParentId !== null) {
    throw new AppError('A main category cannot be reassigned as a subcategory', 400, {
      code: 'MAIN_TO_SUB_FORBIDDEN',
    });
  }

  // Subcategory cannot become a main category if parentId explicitly set to null
  if (existing.parentId !== null && data.parentId === null) {
    throw new AppError('A subcategory must belong to a valid main category', 400, {
      code: 'SUBCATEGORY_REQUIRES_PARENT',
    });
  }

  if (nextParentId && nextParentId !== existing.parentId) {
    await validateParentCategory(prisma, nextParentId, { requireActive: true });
  }

  if (nextName.toLowerCase() !== existing.name.toLowerCase() || nextParentId !== existing.parentId) {
    await ensureUniqueNameInParent(prisma, {
      name: nextName,
      parentId: nextParentId,
      excludeId: existing.id,
    });
  }

  // Status transition rules
  if (data.isActive === false && existing.parentId === null) {
    const activeChildren = await prisma.category.count({
      where: { parentId: existing.id, isActive: true },
    });
    if (activeChildren > 0) {
      throw new AppError(
        'Cannot deactivate a main category while it still has active subcategories. Deactivate its subcategories first.',
        400,
        { code: 'CATEGORY_HAS_ACTIVE_SUBCATEGORIES' }
      );
    }
  }

  if (data.isActive === true && nextParentId) {
    await validateParentCategory(prisma, nextParentId, { requireActive: true });
  }

  const updated = await prisma.category.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: {
      parent: { select: { id: true, name: true } },
      children: {
        include: {
          _count: { select: { products: { where: { deletedAt: null } } } },
        },
      },
      _count: { select: { children: true, products: { where: { deletedAt: null } } } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'CATEGORY_UPDATED',
    entityType: 'Category',
    entityId: updated.id,
    metadata: {
      updatedFields: Object.keys(data),
      name: updated.name,
      isActive: updated.isActive,
    },
    req,
  });

  return formatCategory(updated);
}

export async function updateCategoryStatus(id, isActive, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.category.findUnique({
    where: { id },
    include: { parent: { select: { id: true, name: true, isActive: true } } },
  });

  if (!existing) {
    throw new AppError('Category not found', 404, { code: 'CATEGORY_NOT_FOUND' });
  }

  if (!isActive && existing.parentId === null) {
    const activeChildren = await prisma.category.count({
      where: { parentId: existing.id, isActive: true },
    });
    if (activeChildren > 0) {
      throw new AppError(
        'Cannot deactivate a main category while it still has active subcategories. Deactivate its subcategories first.',
        400,
        { code: 'CATEGORY_HAS_ACTIVE_SUBCATEGORIES' }
      );
    }
  }

  if (isActive && existing.parentId !== null) {
    await validateParentCategory(prisma, existing.parentId, { requireActive: true });
  }

  const updated = await prisma.category.update({
    where: { id: existing.id },
    data: { isActive },
    include: {
      parent: { select: { id: true, name: true } },
      children: {
        include: {
          _count: { select: { products: { where: { deletedAt: null } } } },
        },
      },
      _count: { select: { children: true, products: { where: { deletedAt: null } } } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: isActive ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED',
    entityType: 'Category',
    entityId: updated.id,
    metadata: { name: updated.name, isActive },
    req,
  });

  return formatCategory(updated);
}

export async function deleteCategory(id, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          children: true,
          products: { where: { deletedAt: null } },
        },
      },
    },
  });

  if (!existing) {
    throw new AppError('Category not found', 404, { code: 'CATEGORY_NOT_FOUND' });
  }

  if (existing._count.children > 0) {
    throw new AppError(
      'Cannot delete a main category that still has subcategories. Remove or reassign its subcategories first.',
      400,
      { code: 'CATEGORY_HAS_SUBCATEGORIES' }
    );
  }

  if (existing._count.products > 0) {
    throw new AppError(
      'Cannot delete a category because products are assigned to it. Deactivate it or reassign its products first.',
      400,
      { code: 'CATEGORY_HAS_PRODUCTS' }
    );
  }

  // Also check if any soft-deleted products still reference this category (FK Restrict)
  const totalReferencedProducts = await prisma.product.count({
    where: { categoryId: existing.id },
  });
  if (totalReferencedProducts > 0) {
    throw new AppError(
      'Cannot permanently delete a category referenced by archived products. Deactivate it instead.',
      400,
      { code: 'CATEGORY_HAS_ARCHIVED_PRODUCTS' }
    );
  }

  await prisma.category.delete({ where: { id: existing.id } });

  await recordAuditLog({
    userId: actor.id,
    action: 'CATEGORY_DELETED',
    entityType: 'Category',
    entityId: existing.id,
    metadata: { name: existing.name, type: existing.parentId ? 'SUB' : 'MAIN' },
    req,
  });
}
