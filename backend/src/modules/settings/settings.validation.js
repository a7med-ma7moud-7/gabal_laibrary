import { z } from 'zod';
import { validateTimezone } from '../../utils/dateRange.js';

const optionalTrimmed = (max = 250) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal(''));

const phoneRegex = /^[+]?[0-9\s\-()]{6,25}$/;

export const generalSettingsSchema = z
  .object({
    'library.nameAr': z.string().trim().min(1, 'Arabic library name is required').max(120),
    'library.nameEn': z.string().trim().min(1, 'English library name is required').max(120),
    'library.phone': z
      .string()
      .trim()
      .refine((v) => v === '' || phoneRegex.test(v), 'Invalid phone number format')
      .optional(),
    'library.email': z
      .string()
      .trim()
      .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email format')
      .optional(),
    'library.addressAr': optionalTrimmed(300),
    'library.addressEn': optionalTrimmed(300),
  })
  .strict();

export const localizationSettingsSchema = z
  .object({
    'localization.defaultLanguage': z.enum(['ar', 'en']),
    'localization.timezone': z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((tz) => {
        try {
          validateTimezone(tz);
          return true;
        } catch {
          return false;
        }
      }, 'Invalid IANA timezone identifier'),
    'localization.dateFormat': z.enum(['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY']),
    'localization.timeFormat': z.enum(['12h', '24h']),
    'localization.firstDayOfWeek': z.enum(['saturday', 'sunday', 'monday']),
    'localization.numberFormat': z.enum(['standard', 'western']),
  })
  .strict();

export const inventorySettingsSchema = z
  .object({
    'inventory.defaultMinStockLevel': z
      .number({ invalid_type_error: 'Default minimum stock level must be an integer' })
      .int('Default minimum stock level must be an integer (no decimals)')
      .min(0, 'Default minimum stock level cannot be negative')
      .max(100000, 'Default minimum stock level is too large'),
  })
  .strict();

export const salesSettingsSchema = z
  .object({
    'sales.allowDiscounts': z.boolean(),
    'sales.maxDiscountPercent': z
      .number({ invalid_type_error: 'Max discount percentage must be a number' })
      .min(0, 'Max discount percentage cannot be negative')
      .max(100, 'Max discount percentage cannot exceed 100'),
  })
  .strict();

export const receiptSettingsSchema = z
  .object({
    'receipt.defaultLanguage': z.enum(['ar', 'en']),
    'receipt.showContactInfo': z.boolean(),
    'receipt.showAddress': z.boolean(),
    'receipt.footerAr': optionalTrimmed(300),
    'receipt.footerEn': optionalTrimmed(300),
  })
  .strict();

export const CATEGORY_SCHEMAS = {
  general: generalSettingsSchema,
  localization: localizationSettingsSchema,
  inventory: inventorySettingsSchema,
  sales: salesSettingsSchema,
  receipt: receiptSettingsSchema,
};

export const validateSettingsPayloadSchema = z.object({
  category: z.enum(['general', 'localization', 'inventory', 'sales', 'receipt']),
  values: z.record(z.unknown()),
});
