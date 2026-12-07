import { z } from 'zod';

export const updateRolePermissionsSchema = z.object({
  permissionIds: z
    .array(z.string().trim().min(1))
    .min(1, 'A role must retain at least one permission'),
});
