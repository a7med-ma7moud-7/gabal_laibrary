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

const optionalDateStr = z
  .string()
  .trim()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' })
  .optional();

const optionalIdempotencyKey = z
  .union([z.string().trim().min(8).max(120), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const checkoutItemSchema = z
  .object({
    productId: z.string({ required_error: 'Product is required' }).trim().min(1),
    quantity: z
      .number({ invalid_type_error: 'Quantity must be an integer' })
      .int('Quantity must not contain decimals')
      .min(1, 'Quantity must be at least 1')
      .max(MAX_INT32, 'Quantity exceeds supported limit'),
    lineDiscount: nonNegativeDecimalSchema.optional().default('0.00'),
  })
  .strict();

export const posProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().trim().optional(),
  subcategoryId: z.string().trim().optional(),
});

export const checkoutSchema = z
  .object({
    items: z.array(checkoutItemSchema).min(1, 'Cart cannot be empty'),
    invoiceDiscount: nonNegativeDecimalSchema.optional().default('0.00'),
    amountReceived: nonNegativeDecimalSchema,
    paymentMethod: z.enum(['CASH'], {
      errorMap: () => ({ message: 'Only CASH payment method is supported' }),
    }),
    idempotencyKey: optionalIdempotencyKey,
  })
  .strict();

export const listSalesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  cashierId: z.string().trim().optional(),
  status: z.enum(['COMPLETED', 'CANCELLED']).optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
  sortBy: z.enum(['saleDate', 'totalAmount', 'saleNumber']).default('saleDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const salesSummaryQuerySchema = z.object({
  cashierId: z.string().trim().optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
});

export const cancelSaleSchema = z
  .object({
    cancellationReason: z
      .string({ required_error: 'Cancellation reason is required' })
      .trim()
      .min(3, 'Cancellation reason must be at least 3 characters')
      .max(400, 'Cancellation reason is too long'),
  })
  .strict();
