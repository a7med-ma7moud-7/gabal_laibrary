import { z } from 'zod';
import { toCents } from '../../utils/money.js';

const positiveDecimalSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d{1,10}(\.\d{1,2})?$/.test(val), {
    message: 'Amount must be a positive decimal with up to 2 decimal places',
  })
  .refine((val) => toCents(val) > 0n, {
    message: 'Amount must be greater than zero',
  })
  .transform((val) => {
    const [whole, frac = ''] = val.split('.');
    return `${whole}.${frac.padEnd(2, '0')}`;
  });

const optionalString = (max) =>
  z
    .union([z.string().trim().max(max), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const dateStringSchema = z
  .string({ required_error: 'Expense date is required' })
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' });

const optionalDateStr = z
  .string()
  .trim()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' })
  .optional();

// --- Expense Categories ---

export const listExpenseCategoriesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
});

export const createExpenseCategorySchema = z
  .object({
    name: z
      .string({ required_error: 'Category name is required' })
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(120, 'Category name is too long'),
    nameAr: optionalString(120),
    description: optionalString(400),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateExpenseCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(120, 'Category name is too long')
      .optional(),
    nameAr: optionalString(120),
    description: optionalString(400),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateExpenseCategoryStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});

// --- Expenses ---

export const listExpensesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().trim().optional(),
  status: z.enum(['RECORDED', 'VOIDED']).optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
  sortBy: z.enum(['expenseDate', 'amount', 'createdAt', 'expenseNumber']).default('expenseDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createExpenseSchema = z
  .object({
    categoryId: z
      .string({ required_error: 'Expense category is required' })
      .trim()
      .min(1, 'Expense category is required'),
    title: z
      .string({ required_error: 'Expense title is required' })
      .trim()
      .min(2, 'Expense title must be at least 2 characters')
      .max(160, 'Expense title is too long'),
    description: optionalString(600),
    amount: positiveDecimalSchema,
    expenseDate: dateStringSchema,
    paymentMethod: z.enum(['CASH']).optional().default('CASH'),
    referenceNumber: optionalString(80),
    notes: optionalString(600),
  })
  .strict();

export const updateExpenseSchema = z
  .object({
    categoryId: z.string().trim().min(1, 'Expense category is required').optional(),
    title: z
      .string()
      .trim()
      .min(2, 'Expense title must be at least 2 characters')
      .max(160, 'Expense title is too long')
      .optional(),
    description: optionalString(600),
    amount: positiveDecimalSchema.optional(),
    expenseDate: dateStringSchema.optional(),
    paymentMethod: z.enum(['CASH']).optional(),
    referenceNumber: optionalString(80),
    notes: optionalString(600),
  })
  .strict();

export const voidExpenseSchema = z
  .object({
    voidReason: z
      .string({ required_error: 'Void reason is required' })
      .trim()
      .min(3, 'Void reason must be at least 3 characters')
      .max(400, 'Void reason is too long'),
  })
  .strict();
