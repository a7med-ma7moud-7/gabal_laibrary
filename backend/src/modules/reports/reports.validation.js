import { z } from 'zod';

const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

export const financialReportQuerySchema = z.object({
  startDate: z
    .string()
    .regex(dateStringRegex, 'startDate must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(dateStringRegex, 'endDate must be in YYYY-MM-DD format')
    .optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  granularity: z.enum(['daily', 'monthly']).optional(),
});
