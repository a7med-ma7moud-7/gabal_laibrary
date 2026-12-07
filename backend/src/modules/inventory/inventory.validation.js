import { z } from 'zod';

const MAX_INT32 = 2147483647;

export const MOVEMENT_TYPES = [
  'OPENING_STOCK',
  'STOCK_IN',
  'STOCK_OUT',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'DAMAGED',
  'LOST',
  'PURCHASE_RECEIVED',
  'SALE',
  'SALE_RETURN',
  'PURCHASE_RETURN',
  'REVERSAL',
];

export const ADJUSTMENT_TYPES = ['INCREASE', 'DECREASE'];

export const ADJUSTMENT_STATUSES = ['DRAFT', 'COMPLETED', 'CANCELLED'];

export const STOCK_REASONS = [
  'INITIAL_COUNT',
  'PHYSICAL_COUNT',
  'DAMAGED',
  'LOST',
  'FOUND',
  'DATA_CORRECTION',
  'OTHER',
];

export const STOCK_STATUSES = ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'INACTIVE'];

const optionalNotes = z
  .union([z.string().trim().max(500, 'Notes are too long'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const optionalIdempotencyKey = z
  .union([z.string().trim().min(8).max(120), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const optionalDateStr = z
  .string()
  .trim()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' })
  .optional();

export const listInventoryProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  mainCategoryId: z.string().trim().optional(),
  subCategoryId: z.string().trim().optional(),
  stockStatus: z.enum(STOCK_STATUSES).optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  sortBy: z.enum(['name', 'sku', 'quantity', 'minStockLevel', 'updatedAt']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const listMovementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional(),
  productId: z.string().trim().optional(),
  movementType: z.enum(MOVEMENT_TYPES).optional(),
  reason: z.enum(STOCK_REASONS).optional(),
  createdById: z.string().trim().optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
  sortBy: z.enum(['createdAt', 'quantity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const listAdjustmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional(),
  productId: z.string().trim().optional(),
  adjustmentType: z.enum(ADJUSTMENT_TYPES).optional(),
  reason: z.enum(STOCK_REASONS).optional(),
  status: z.enum(ADJUSTMENT_STATUSES).optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
});

export const createAdjustmentSchema = z.object({
  productId: z.string({ required_error: 'Product is required' }).trim().min(1, 'Product is required'),
  adjustmentType: z.enum(ADJUSTMENT_TYPES, {
    errorMap: () => ({ message: 'Adjustment type must be INCREASE or DECREASE' }),
  }),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a positive integer' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be greater than zero')
    .max(MAX_INT32, 'Quantity exceeds supported limit'),
  reason: z.enum(STOCK_REASONS, {
    errorMap: () => ({ message: 'Invalid adjustment reason' }),
  }),
  notes: optionalNotes,
  idempotencyKey: optionalIdempotencyKey,
});

export const reverseAdjustmentSchema = z.object({
  notes: optionalNotes,
  idempotencyKey: optionalIdempotencyKey,
});
