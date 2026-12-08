import { z } from 'zod';

const MAX_INT32 = 2147483647;

const decimalPriceSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d{1,10}(\.\d{1,2})?$/.test(val), {
    message: 'Price must be a non-negative decimal with up to 2 decimal places',
  })
  .transform((val) => {
    const [whole, frac = ''] = val.split('.');
    return `${whole}.${frac.padEnd(2, '0')}`;
  });

const optionalBarcode = z
  .union([z.string().trim().max(80, 'Barcode is too long'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const optionalDescription = z
  .union([z.string().trim().max(1000, 'Description is too long'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const skuRule = z
  .string()
  .trim()
  .min(2, 'SKU must be at least 2 characters')
  .max(64, 'SKU is too long')
  .regex(/^[A-Za-z0-9._-]+$/, 'SKU may only contain letters, numbers, dots, underscores, and hyphens');

const optionalSkuRule = z
  .union([skuRule, z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  mainCategoryId: z.string().trim().optional(),
  subCategoryId: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  lowStock: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  sortBy: z.enum(['createdAt', 'name', 'sku', 'sellingPrice', 'quantity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createProductSchema = z.object({
  name: z
    .string({ required_error: 'Product name is required' })
    .trim()
    .min(2, 'Product name must be at least 2 characters')
    .max(180, 'Product name is too long'),
  sku: optionalSkuRule,
  barcode: optionalBarcode,
  description: optionalDescription,
  mainCategoryId: z.string().trim().min(1).optional(),
  categoryId: z
    .string({ required_error: 'Subcategory is required' })
    .trim()
    .min(1, 'Subcategory is required'),
  purchasePrice: decimalPriceSchema,
  sellingPrice: decimalPriceSchema,
  quantity: z.coerce
    .number({ invalid_type_error: 'Opening quantity must be an integer' })
    .int('Opening quantity must be a whole number')
    .min(0, 'Opening quantity cannot be negative')
    .max(MAX_INT32, 'Opening quantity exceeds supported limit')
    .default(0),
  minStockLevel: z.coerce
    .number({ invalid_type_error: 'Minimum stock level must be an integer' })
    .int('Minimum stock level must be a whole number')
    .min(0, 'Minimum stock level cannot be negative')
    .max(MAX_INT32, 'Minimum stock level exceeds supported limit')
    .optional(),
  unit: z.enum(['PIECE']).default('PIECE'),
  isActive: z.boolean().optional().default(true),
  openingStockNotes: z
    .union([z.string().trim().max(300), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

// Strict schema intentionally omits `quantity` — direct stock modification is forbidden via product edit
export const updateProductSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Product name must be at least 2 characters')
      .max(180, 'Product name is too long')
      .optional(),
    sku: optionalSkuRule,
    barcode: optionalBarcode,
    description: optionalDescription,
    mainCategoryId: z.string().trim().min(1).optional(),
    categoryId: z.string().trim().min(1, 'Subcategory is required').optional(),
    purchasePrice: decimalPriceSchema.optional(),
    sellingPrice: decimalPriceSchema.optional(),
    minStockLevel: z.coerce
      .number({ invalid_type_error: 'Minimum stock level must be an integer' })
      .int('Minimum stock level must be a whole number')
      .min(0, 'Minimum stock level cannot be negative')
      .max(MAX_INT32, 'Minimum stock level exceeds supported limit')
      .optional(),
    unit: z.enum(['PIECE']).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateProductStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});
