import { z } from 'zod';

const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  startDate: z
    .string()
    .regex(dateStringRegex, 'startDate must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(dateStringRegex, 'endDate must be in YYYY-MM-DD format')
    .optional(),
  userId: z.string().trim().min(1).optional(),
  action: z.string().trim().min(1).optional(),
  entityType: z.string().trim().min(1).optional(),
  search: z.string().trim().max(120).optional(),
});
