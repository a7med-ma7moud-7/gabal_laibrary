import { z } from 'zod';

const optionalEmail = z
  .union([z.string().trim().email('Invalid email address').max(120), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val.toLowerCase() : null));

const optionalPhone = z
  .union([z.string().trim().max(30, 'Phone number is too long'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null));

const usernameRule = z
  .string({ required_error: 'Username is required' })
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(50, 'Username must be at most 50 characters')
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    'Username may only contain letters, numbers, dots, underscores, and hyphens'
  )
  .transform((val) => val.toLowerCase());

const passwordRule = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  roleId: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
});

export const createUserSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name is too long'),
  username: usernameRule,
  email: optionalEmail,
  phone: optionalPhone,
  password: passwordRule,
  roleId: z.string({ required_error: 'Role is required' }).trim().min(1, 'Role is required'),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120).optional(),
    username: usernameRule.optional(),
    email: optionalEmail,
    phone: optionalPhone,
    roleId: z.string().trim().min(1, 'Role is required').optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean is required' }),
});

export const resetPasswordSchema = z.object({
  newPassword: passwordRule,
});
