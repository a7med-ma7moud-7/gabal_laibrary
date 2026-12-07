import { z } from 'zod';

const MAX_INT32 = 2147483647;

const nonNegativeDecimalSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d{1,10}(\.\d{1,2})?$/.test(val), {
    message: 'Must be a non-negative decimal with up to 2 decimal places',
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
  .string({ required_error: 'Purchase date is required' })
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' });

const optionalDateStr = z
  .string()
  .trim()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' })
  .optional();

const purchaseItemInputSchema = z
  .object({
    productId: z.string({ required_error: 'Product is required' }).trim().min(1, 'Product is required'),
    quantity: z
      .number({ invalid_type_error: 'Quantity must be a whole number' })
      .int('Quantity must not contain decimals')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_INT32, 'Quantity exceeds supported limit'),
    unitCost: nonNegativeDecimalSchema,
    lineDiscount: nonNegativeDecimalSchema.optional().default('0.00'),
  })
  .strict();

export const listPurchasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  supplierId: z.string().trim().optional(),
  status: z.enum(['DRAFT', 'RECEIVED', 'CANCELLED']).optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
  sortBy: z.enum(['purchaseDate', 'createdAt', 'totalAmount', 'purchaseNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createPurchaseSchema = z
  .object({
    supplierId: z
      .string({ required_error: 'Supplier is required' })
      .trim()
      .min(1, 'Supplier is required'),
    supplierInvoiceNumber: optionalString(80),
    purchaseDate: dateStringSchema,
    discountAmount: nonNegativeDecimalSchema.optional().default('0.00'),
    notes: optionalString(800),
    items: z
      .array(purchaseItemInputSchema)
      .min(1, 'Purchase invoice must contain at least one item'),
  })
  .strict();

export const updatePurchaseSchema = z
  .object({
    supplierId: z.string().trim().min(1, 'Supplier is required').optional(),
    supplierInvoiceNumber: optionalString(80),
    purchaseDate: dateStringSchema.optional(),
    discountAmount: nonNegativeDecimalSchema.optional(),
    notes: optionalString(800),
    items: z
      .array(purchaseItemInputSchema)
      .min(1, 'Purchase invoice must contain at least one item')
      .optional(),
  })
  .strict();
