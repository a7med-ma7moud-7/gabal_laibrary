import { z } from 'zod';

const optionalDescription = z
  .union([z.string().trim().max(500, 'Description is too long'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const optionalParentId = z
  .union([z.string().trim().min(1), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().max(100).optional(),
  type: z.enum(['main', 'sub']).optional(),
  parentId: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
});

export const treeQuerySchema = z.object({
  activeOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
});

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Category name is required' })
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(120, 'Category name is too long'),
  description: optionalDescription,
  parentId: optionalParentId,
  sortOrder: z.coerce.number().int().min(0).max(99999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(120, 'Category name is too long')
      .optional(),
    description: optionalDescription,
    parentId: optionalParentId,
    sortOrder: z.coerce.number().int().min(0).max(99999).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateCategoryStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});
