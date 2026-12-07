import { z } from 'zod';

const optionalString = (max) =>
  z
    .union([z.string().trim().max(max), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const optionalEmail = z
  .union([z.string().trim().email('Invalid email address').max(120), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val.toLowerCase() : null));

const optionalDateStr = z
  .string()
  .trim()
  .refine((val) => !val || !Number.isNaN(Date.parse(val)), { message: 'Invalid date format' })
  .optional();

export const listSuppliersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  sortBy: z.enum(['createdAt', 'name', 'supplierCode']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createSupplierSchema = z
  .object({
    name: z
      .string({ required_error: 'Supplier name is required' })
      .trim()
      .min(2, 'Supplier name must be at least 2 characters')
      .max(160, 'Supplier name is too long'),
    contactPerson: optionalString(120),
    phone: optionalString(40),
    email: optionalEmail,
    address: optionalString(300),
    taxNumber: optionalString(60),
    notes: optionalString(600),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateSupplierSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Supplier name must be at least 2 characters')
      .max(160, 'Supplier name is too long')
      .optional(),
    contactPerson: optionalString(120),
    phone: optionalString(40),
    email: optionalEmail,
    address: optionalString(300),
    taxNumber: optionalString(60),
    notes: optionalString(600),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateSupplierStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});

export const supplierPurchasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['DRAFT', 'RECEIVED', 'CANCELLED']).optional(),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
});
