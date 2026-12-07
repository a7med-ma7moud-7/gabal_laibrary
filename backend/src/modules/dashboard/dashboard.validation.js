import { z } from 'zod';

const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

const baseDateQuery = {
  startDate: z
    .string()
    .regex(dateStringRegex, 'startDate must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(dateStringRegex, 'endDate must be in YYYY-MM-DD format')
    .optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
};

export const dashboardOverviewQuerySchema = z.object({
  ...baseDateQuery,
});

export const dashboardSalesTrendQuerySchema = z.object({
  ...baseDateQuery,
  groupBy: z.enum(['day', 'month']).optional().default('day'),
});

export const dashboardTopProductsQuerySchema = z.object({
  ...baseDateQuery,
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

export const dashboardSalesByCategoryQuerySchema = z.object({
  ...baseDateQuery,
  limit: z.coerce.number().int().min(1).max(20).optional().default(10),
});

export const dashboardInventoryAlertsQuerySchema = z.object({
  type: z.enum(['LOW_STOCK', 'OUT_OF_STOCK', 'ALL']).optional().default('ALL'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

export const dashboardRecentActivityQuerySchema = z.object({
  type: z.enum(['SALES', 'PURCHASES', 'EXPENSES', 'INVENTORY', 'ALL']).optional().default('ALL'),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

export const dashboardExpensesByCategoryQuerySchema = z.object({
  ...baseDateQuery,
});
