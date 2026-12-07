import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import { buildCsv, resolveDateRange } from '../../utils/dateRange.js';
import { formatDecimalValue } from '../../utils/money.js';
import { generateExpenseNumber } from '../../utils/sequence.js';

const EXPENSE_INCLUDE = {
  category: {
    select: { id: true, name: true, nameAr: true, isActive: true },
  },
  createdBy: { select: { id: true, fullName: true, username: true } },
  updatedBy: { select: { id: true, fullName: true, username: true } },
  voidedBy: { select: { id: true, fullName: true, username: true } },
};

function formatCategory(cat) {
  return {
    id: cat.id,
    name: cat.name,
    nameAr: cat.nameAr ?? null,
    description: cat.description ?? null,
    isActive: Boolean(cat.isActive),
    expensesCount: cat._count?.expenses ?? 0,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
  };
}

function formatExpense(e) {
  return {
    id: e.id,
    expenseNumber: e.expenseNumber,
    categoryId: e.categoryId,
    category: e.category
      ? {
          id: e.category.id,
          name: e.category.name,
          nameAr: e.category.nameAr ?? null,
          isActive: Boolean(e.category.isActive),
        }
      : null,
    title: e.title,
    description: e.description ?? null,
    amount: formatDecimalValue(e.amount),
    expenseDate: e.expenseDate,
    paymentMethod: e.paymentMethod,
    status: e.status,
    referenceNumber: e.referenceNumber ?? null,
    notes: e.notes ?? null,
    createdBy: e.createdBy || null,
    updatedBy: e.updatedBy || null,
    voidedBy: e.voidedBy || null,
    voidedAt: e.voidedAt ?? null,
    voidReason: e.voidReason ?? null,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

// ============================================
// Expense Categories
// ============================================

export async function listExpenseCategories({ search, isActive } = {}) {
  const prisma = getPrismaClient();

  const where = { deletedAt: null };
  if (typeof isActive === 'boolean') where.isActive = isActive;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { nameAr: { contains: search, mode: 'insensitive' } },
    ];
  }

  const records = await prisma.expenseCategory.findMany({
    where,
    include: { _count: { select: { expenses: true } } },
    orderBy: { name: 'asc' },
  });

  return records.map(formatCategory);
}

export async function getExpenseCategoryById(id) {
  const prisma = getPrismaClient();
  const cat = await prisma.expenseCategory.findFirst({
    where: { id, deletedAt: null },
    include: { _count: { select: { expenses: true } } },
  });

  if (!cat) {
    throw new AppError('Expense category not found', 404, { code: 'EXPENSE_CATEGORY_NOT_FOUND' });
  }

  return formatCategory(cat);
}

export async function createExpenseCategory(data, actor, req) {
  const prisma = getPrismaClient();

  const dup = await prisma.expenseCategory.findFirst({
    where: {
      deletedAt: null,
      isActive: true,
      name: { equals: data.name, mode: 'insensitive' },
    },
  });

  if (dup) {
    throw new AppError('An active expense category with this name already exists', 409, {
      code: 'DUPLICATE_EXPENSE_CATEGORY',
    });
  }

  const created = await prisma.expenseCategory.create({
    data: {
      name: data.name,
      nameAr: data.nameAr ?? null,
      description: data.description ?? null,
      isActive: data.isActive ?? true,
    },
    include: { _count: { select: { expenses: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_CATEGORY_CREATED',
    entityType: 'ExpenseCategory',
    entityId: created.id,
    metadata: { name: created.name, nameAr: created.nameAr },
    req,
  });

  return formatCategory(created);
}

export async function updateExpenseCategory(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.expenseCategory.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Expense category not found', 404, { code: 'EXPENSE_CATEGORY_NOT_FOUND' });
  }

  if (data.name && data.name.toLowerCase() !== existing.name.toLowerCase()) {
    const dup = await prisma.expenseCategory.findFirst({
      where: {
        deletedAt: null,
        isActive: true,
        id: { not: existing.id },
        name: { equals: data.name, mode: 'insensitive' },
      },
    });
    if (dup) {
      throw new AppError('An active expense category with this name already exists', 409, {
        code: 'DUPLICATE_EXPENSE_CATEGORY',
      });
    }
  }

  const updated = await prisma.expenseCategory.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.nameAr !== undefined ? { nameAr: data.nameAr } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: { _count: { select: { expenses: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_CATEGORY_UPDATED',
    entityType: 'ExpenseCategory',
    entityId: updated.id,
    metadata: { updatedFields: Object.keys(data), name: updated.name },
    req,
  });

  return formatCategory(updated);
}

export async function updateExpenseCategoryStatus(id, isActive, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.expenseCategory.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('Expense category not found', 404, { code: 'EXPENSE_CATEGORY_NOT_FOUND' });
  }

  const updated = await prisma.expenseCategory.update({
    where: { id: existing.id },
    data: { isActive },
    include: { _count: { select: { expenses: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_CATEGORY_STATUS_CHANGED',
    entityType: 'ExpenseCategory',
    entityId: updated.id,
    metadata: { name: updated.name, isActive },
    req,
  });

  return formatCategory(updated);
}

export async function deleteExpenseCategory(id, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.expenseCategory.findFirst({
    where: { id, deletedAt: null },
    include: { _count: { select: { expenses: true } } },
  });

  if (!existing) {
    throw new AppError('Expense category not found', 404, { code: 'EXPENSE_CATEGORY_NOT_FOUND' });
  }

  if (existing._count.expenses > 0) {
    throw new AppError(
      'Cannot delete an expense category with historical expense records. Deactivate it instead.',
      400,
      { code: 'EXPENSE_CATEGORY_HAS_EXPENSES' }
    );
  }

  await prisma.expenseCategory.update({
    where: { id: existing.id },
    data: { isActive: false, deletedAt: new Date() },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_CATEGORY_STATUS_CHANGED',
    entityType: 'ExpenseCategory',
    entityId: existing.id,
    metadata: { name: existing.name, deleted: true },
    req,
  });
}

// ============================================
// Expenses
// ============================================

async function validateActiveExpenseCategory(prisma, categoryId) {
  const cat = await prisma.expenseCategory.findFirst({
    where: { id: categoryId, deletedAt: null },
  });

  if (!cat) {
    throw new AppError('Selected expense category does not exist', 400, {
      code: 'INVALID_EXPENSE_CATEGORY',
    });
  }

  if (!cat.isActive) {
    throw new AppError('Selected expense category is inactive', 400, {
      code: 'EXPENSE_CATEGORY_INACTIVE',
    });
  }

  return cat;
}

export async function listExpenses({
  page = 1,
  limit = 10,
  search,
  categoryId,
  status,
  fromDate,
  toDate,
  sortBy = 'expenseDate',
  sortOrder = 'desc',
}) {
  const prisma = getPrismaClient();

  const where = {};
  if (categoryId) where.categoryId = categoryId;
  if (status) where.status = status;

  if (fromDate || toDate) {
    const range = resolveDateRange({
      startDate: fromDate || '2000-01-01',
      endDate: toDate || '2099-12-31',
    });
    where.expenseDate = {
      ...(fromDate ? { gte: range.startUtc } : {}),
      ...(toDate ? { lt: range.endExclusiveUtc } : {}),
    };
  }

  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { expenseNumber: { contains: search, mode: 'insensitive' } },
      { referenceNumber: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [total, records] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where,
      include: EXPENSE_INCLUDE,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatExpense),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getExpenseById(id) {
  const prisma = getPrismaClient();
  const expense = await prisma.expense.findUnique({
    where: { id },
    include: EXPENSE_INCLUDE,
  });

  if (!expense) {
    throw new AppError('Expense not found', 404, { code: 'EXPENSE_NOT_FOUND' });
  }

  return formatExpense(expense);
}

export async function createExpense(data, actor, req) {
  const prisma = getPrismaClient();
  await validateActiveExpenseCategory(prisma, data.categoryId);

  const created = await prisma.$transaction(async (tx) => {
    const expenseNumber = await generateExpenseNumber(tx);
    return tx.expense.create({
      data: {
        expenseNumber,
        categoryId: data.categoryId,
        title: data.title,
        description: data.description ?? null,
        amount: data.amount,
        expenseDate: new Date(data.expenseDate),
        paymentMethod: data.paymentMethod || 'CASH',
        status: 'RECORDED',
        referenceNumber: data.referenceNumber ?? null,
        notes: data.notes ?? null,
        createdById: actor.id,
      },
      include: EXPENSE_INCLUDE,
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_CREATED',
    entityType: 'Expense',
    entityId: created.id,
    metadata: {
      expenseNumber: created.expenseNumber,
      categoryId: created.categoryId,
      amount: formatDecimalValue(created.amount),
      expenseDate: created.expenseDate,
    },
    req,
  });

  return formatExpense(created);
}

export async function updateExpense(id, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.expense.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError('Expense not found', 404, { code: 'EXPENSE_NOT_FOUND' });
  }

  if (existing.status !== 'RECORDED') {
    throw new AppError('Voided expenses cannot be edited', 400, {
      code: 'EXPENSE_VOIDED_NOT_EDITABLE',
    });
  }

  if (data.categoryId && data.categoryId !== existing.categoryId) {
    await validateActiveExpenseCategory(prisma, data.categoryId);
  }

  const updated = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.amount !== undefined ? { amount: data.amount } : {}),
      ...(data.expenseDate !== undefined ? { expenseDate: new Date(data.expenseDate) } : {}),
      ...(data.paymentMethod !== undefined ? { paymentMethod: data.paymentMethod } : {}),
      ...(data.referenceNumber !== undefined ? { referenceNumber: data.referenceNumber } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      updatedById: actor.id,
    },
    include: EXPENSE_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_UPDATED',
    entityType: 'Expense',
    entityId: updated.id,
    metadata: {
      expenseNumber: updated.expenseNumber,
      updatedFields: Object.keys(data),
      previousAmount: formatDecimalValue(existing.amount),
      newAmount: formatDecimalValue(updated.amount),
    },
    req,
  });

  return formatExpense(updated);
}

export async function voidExpense(id, { voidReason }, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Expense not found', 404, { code: 'EXPENSE_NOT_FOUND' });
  }

  if (existing.status === 'VOIDED') {
    throw new AppError('This expense has already been voided', 400, {
      code: 'EXPENSE_ALREADY_VOIDED',
    });
  }

  const updated = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      status: 'VOIDED',
      voidedById: actor.id,
      voidedAt: new Date(),
      voidReason,
    },
    include: EXPENSE_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'EXPENSE_VOIDED',
    entityType: 'Expense',
    entityId: updated.id,
    metadata: {
      expenseNumber: updated.expenseNumber,
      amount: formatDecimalValue(updated.amount),
      voidReason,
    },
    req,
  });

  return formatExpense(updated);
}

export async function exportExpensesCsv(filters) {
  const result = await listExpenses({ ...filters, page: 1, limit: 1000 });
  const headers = [
    'Expense Number',
    'Title',
    'Category',
    'Amount',
    'Expense Date',
    'Payment Method',
    'Status',
    'Created By',
  ];
  const rows = result.items.map((e) => [
    e.expenseNumber,
    e.title,
    e.category?.name || '',
    e.amount,
    new Date(e.expenseDate).toISOString().slice(0, 10),
    e.paymentMethod,
    e.status,
    e.createdBy?.fullName || '',
  ]);
  return buildCsv(headers, rows);
}
