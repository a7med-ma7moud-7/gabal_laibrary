import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import {
  FIXED_SYSTEM_CONSTANTS,
  parseSettingValue,
  serializeSettingValue,
  SETTING_CATEGORIES,
  SETTINGS_BY_KEY,
  SETTINGS_CATALOG,
} from './settingsCatalog.js';
import { CATEGORY_SCHEMAS } from './settings.validation.js';

export async function seedDefaultSettings(prismaInstance = null) {
  const prisma = prismaInstance || getPrismaClient();
  for (const def of SETTINGS_CATALOG) {
    const existing = await prisma.systemSetting.findUnique({ where: { key: def.key } });
    if (!existing) {
      await prisma.systemSetting.create({
        data: {
          key: def.key,
          value: def.defaultValue,
          valueType: def.valueType,
          category: def.category,
          description: def.description,
        },
      });
    }
  }
}

export async function getAllSettingsMap() {
  const prisma = getPrismaClient();
  const rows = await prisma.systemSetting.findMany();
  const byKey = new Map(rows.map((r) => [r.key, r]));

  const values = {};
  const meta = {};

  for (const def of SETTINGS_CATALOG) {
    const row = byKey.get(def.key);
    const raw = row ? row.value : def.defaultValue;
    values[def.key] = parseSettingValue(raw, def.valueType);
    meta[def.key] = {
      key: def.key,
      category: def.category,
      valueType: def.valueType,
      description: def.description,
      updatedAt: row?.updatedAt ?? null,
      updatedById: row?.updatedById ?? null,
    };
  }

  return { values, meta };
}

export async function getAllSettings() {
  const { values, meta } = await getAllSettingsMap();
  const grouped = {};

  for (const catKey of Object.keys(SETTING_CATEGORIES)) {
    grouped[catKey] = {};
  }

  for (const def of SETTINGS_CATALOG) {
    grouped[def.category][def.key] = values[def.key];
  }

  return {
    settings: grouped,
    flat: values,
    meta,
    fixed: FIXED_SYSTEM_CONSTANTS,
  };
}

export async function getSettingsByCategory(category) {
  if (!SETTING_CATEGORIES[category]) {
    throw new AppError(`Unsupported settings category: ${category}`, 404, {
      code: 'SETTINGS_CATEGORY_NOT_FOUND',
    });
  }

  const { values, meta } = await getAllSettingsMap();
  const categoryValues = {};
  const categoryMeta = {};

  for (const def of SETTINGS_CATALOG) {
    if (def.category === category) {
      categoryValues[def.key] = values[def.key];
      categoryMeta[def.key] = meta[def.key];
    }
  }

  return {
    category,
    values: categoryValues,
    meta: categoryMeta,
    fixed: FIXED_SYSTEM_CONSTANTS,
  };
}

export function validateCategoryValues(category, payload) {
  const schema = CATEGORY_SCHEMAS[category];
  if (!schema) {
    throw new AppError(`Unsupported settings category: ${category}`, 404, {
      code: 'SETTINGS_CATEGORY_NOT_FOUND',
    });
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const details = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      details[path] = details[path] || [];
      details[path].push(issue.message);
    }
    throw new AppError('Settings validation failed', 400, {
      code: 'VALIDATION_ERROR',
      details,
    });
  }
  return parsed.data;
}

export async function updateSettingsByCategory(category, payload, actor, req = null) {
  const validated = validateCategoryValues(category, payload);
  const prisma = getPrismaClient();

  const { values: currentValues } = await getAllSettingsMap();
  const changes = {};

  for (const [key, nextVal] of Object.entries(validated)) {
    const prevVal = currentValues[key];
    if (prevVal !== nextVal) {
      changes[key] = { before: prevVal, after: nextVal };
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const [key, nextVal] of Object.entries(validated)) {
      const def = SETTINGS_BY_KEY[key];
      const serialized = serializeSettingValue(nextVal, def.valueType);
      const existing = await tx.systemSetting.findUnique({ where: { key } });

      if (existing) {
        await tx.systemSetting.update({
          where: { key },
          data: {
            value: serialized,
            updatedById: actor.id,
          },
        });
      } else {
        await tx.systemSetting.create({
          data: {
            key,
            value: serialized,
            valueType: def.valueType,
            category: def.category,
            description: def.description,
            updatedById: actor.id,
          },
        });
      }
    }

    if (Object.keys(changes).length > 0) {
      await recordAuditLog({
        userId: actor.id,
        action: 'SETTINGS_UPDATED',
        entityType: 'SystemSetting',
        entityId: category,
        description: `Updated ${category} system settings (${Object.keys(changes).join(', ')})`,
        metadata: {
          category,
          changes,
        },
        req,
        tx,
      });
    }
  });

  return getSettingsByCategory(category);
}

export async function getDefaultMinStockLevel() {
  try {
    const prisma = getPrismaClient();
    const row = await prisma.systemSetting.findUnique({
      where: { key: 'inventory.defaultMinStockLevel' },
    });
    if (row) {
      const parsed = Number.parseInt(row.value, 10);
      if (Number.isInteger(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // Fallback to safe default
  }
  return 10;
}
