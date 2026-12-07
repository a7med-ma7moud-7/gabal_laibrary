import '../src/config/env.js';
import { disconnectDatabase, getPrismaClient } from '../src/config/database.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS_CATALOG,
  SYSTEM_ROLES,
} from '../src/config/permissionsCatalog.js';
import { seedDefaultSettings } from '../src/modules/settings/settings.service.js';

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Rent', nameAr: 'الإيجار', description: 'Monthly library branch rent.' },
  { name: 'Electricity', nameAr: 'الكهرباء', description: 'Electricity utility bills.' },
  { name: 'Water', nameAr: 'المياه', description: 'Water utility bills.' },
  { name: 'Internet and Communications', nameAr: 'الإنترنت والاتصالات', description: 'Internet and phone services.' },
  { name: 'Salaries', nameAr: 'الرواتب والأجور', description: 'Staff salaries and wages.' },
  { name: 'Maintenance', nameAr: 'الصيانة', description: 'Equipment and facility maintenance.' },
  { name: 'Cleaning', nameAr: 'النظافة', description: 'Cleaning supplies and services.' },
  { name: 'Transportation', nameAr: 'النقل والمواصلات', description: 'Local delivery and transport costs.' },
  { name: 'Marketing', nameAr: 'التسويق والإعلان', description: 'Promotional and advertising expenses.' },
  { name: 'Office Supplies', nameAr: 'المستلزمات المكتبية', description: 'Internal branch stationery and supplies.' },
  { name: 'Other Expenses', nameAr: 'مصروفات أخرى', description: 'Miscellaneous operating expenses.' },
];

export async function seedDefaultExpenseCategories(prisma = getPrismaClient()) {
  if (!prisma.expenseCategory) return 0;
  let seeded = 0;
  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    const existing = await prisma.expenseCategory.findFirst({
      where: { name: { equals: cat.name, mode: 'insensitive' }, deletedAt: null },
    });
    if (!existing) {
      await prisma.expenseCategory.create({
        data: {
          name: cat.name,
          nameAr: cat.nameAr,
          description: cat.description,
          isActive: true,
        },
      });
      seeded += 1;
    }
  }
  return seeded;
}

export async function seedRolesAndPermissions(prisma = getPrismaClient()) {
  // 1. Upsert permissions idempotently
  const permissionMap = new Map();
  for (const perm of PERMISSIONS_CATALOG) {
    const saved = await prisma.permission.upsert({
      where: { key: perm.key },
      update: {
        name: perm.name,
        description: perm.description,
        module: perm.module,
      },
      create: perm,
    });
    permissionMap.set(saved.key, saved);
  }

  // 2. Upsert system roles idempotently
  const roleMap = new Map();
  for (const role of SYSTEM_ROLES) {
    const saved = await prisma.role.upsert({
      where: { name: role.name },
      update: {
        description: role.description,
        isSystem: role.isSystem,
      },
      create: role,
    });
    roleMap.set(saved.name, saved);
  }

  // 3. Assign default role permissions only if the role currently has none
  //    (preserves any custom permission edits made later by an Admin)
  for (const [roleName, permKeys] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const role = roleMap.get(roleName);
    if (!role) continue;

    const existingCount = await prisma.rolePermission.count({
      where: { roleId: role.id },
    });

    if (existingCount === 0) {
      const records = permKeys
        .map((key) => permissionMap.get(key))
        .filter(Boolean)
        .map((perm) => ({
          roleId: role.id,
          permissionId: perm.id,
        }));

      if (records.length > 0) {
        await prisma.rolePermission.createMany({
          data: records,
          skipDuplicates: true,
        });
      }
    }
  }

  const expenseCategoriesSeeded = await seedDefaultExpenseCategories(prisma);

  return {
    rolesCount: roleMap.size,
    permissionsCount: permissionMap.size,
    expenseCategoriesSeeded,
  };
}

// Execute when run directly from CLI
const isDirectRun = process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  seedRolesAndPermissions()
    .then(async ({ rolesCount, permissionsCount }) => {
      await seedDefaultExpenseCategories();
      await seedDefaultSettings();
      console.log(`Seed complete: ${rolesCount} system roles, ${permissionsCount} permissions, default expense categories & system settings.`);
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await disconnectDatabase();
    });
}
