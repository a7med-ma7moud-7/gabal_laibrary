import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';

const PROTECTED_ADMIN_PERMISSIONS = ['dashboard.view', 'users.view', 'users.update', 'roles.view', 'roles.manage'];

function formatRole(role) {
  const permissions = (role.rolePermissions || [])
    .map((rp) => rp.permission)
    .filter(Boolean)
    .map((p) => ({
      id: p.id,
      key: p.key,
      name: p.name,
      description: p.description,
      module: p.module,
    }));

  return {
    id: role.id,
    name: role.name,
    description: role.description ?? null,
    isSystem: Boolean(role.isSystem),
    userCount: role._count?.users ?? 0,
    permissionCount: permissions.length,
    permissions,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

export async function listRoles() {
  const prisma = getPrismaClient();
  const roles = await prisma.role.findMany({
    include: {
      rolePermissions: {
        include: { permission: true },
      },
      _count: {
        select: { users: true },
      },
    },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });

  return roles.map(formatRole);
}

export async function getRoleById(roleId) {
  const prisma = getPrismaClient();
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: {
      rolePermissions: {
        include: { permission: true },
      },
      _count: {
        select: { users: true },
      },
    },
  });

  if (!role) {
    throw new AppError('Role not found', 404, { code: 'ROLE_NOT_FOUND' });
  }

  return formatRole(role);
}

export async function listPermissions() {
  const prisma = getPrismaClient();
  const permissions = await prisma.permission.findMany({
    orderBy: [{ module: 'asc' }, { key: 'asc' }],
  });

  return permissions.map((p) => ({
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description ?? null,
    module: p.module,
  }));
}

export async function updateRolePermissions(roleId, permissionIds, actor, req) {
  const prisma = getPrismaClient();

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: {
      rolePermissions: {
        include: { permission: true },
      },
    },
  });

  if (!role) {
    throw new AppError('Role not found', 404, { code: 'ROLE_NOT_FOUND' });
  }

  const uniqueIds = [...new Set(permissionIds)];
  const validPermissions = await prisma.permission.findMany({
    where: { id: { in: uniqueIds } },
  });

  if (validPermissions.length !== uniqueIds.length) {
    throw new AppError('One or more selected permissions do not exist', 400, {
      code: 'INVALID_PERMISSIONS',
    });
  }

  // Prevent ADMIN role from accidentally losing core administrative access
  if (role.name === 'ADMIN') {
    const selectedKeys = new Set(validPermissions.map((p) => p.key));
    const missingRequired = PROTECTED_ADMIN_PERMISSIONS.filter((k) => !selectedKeys.has(k));
    if (missingRequired.length > 0) {
      throw new AppError(
        `ADMIN role must retain core administrative permissions: ${missingRequired.join(', ')}`,
        400,
        { code: 'ADMIN_CORE_PERMISSIONS_REQUIRED' }
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    await tx.rolePermission.createMany({
      data: uniqueIds.map((permissionId) => ({
        roleId: role.id,
        permissionId,
      })),
      skipDuplicates: true,
    });
  });

  const updated = await getRoleById(role.id);

  await recordAuditLog({
    userId: actor.id,
    action: 'ROLE_PERMISSIONS_UPDATED',
    entityType: 'Role',
    entityId: role.id,
    metadata: {
      roleName: role.name,
      permissionCount: updated.permissions.length,
      permissionKeys: updated.permissions.map((p) => p.key),
    },
    req,
  });

  return updated;
}

export async function deleteRole(roleId, actor, req) {
  const prisma = getPrismaClient();
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { _count: { select: { users: true } } },
  });

  if (!role) {
    throw new AppError('Role not found', 404, { code: 'ROLE_NOT_FOUND' });
  }

  if (role.isSystem) {
    throw new AppError('System roles cannot be deleted', 400, {
      code: 'SYSTEM_ROLE_PROTECTED',
    });
  }

  if (role._count.users > 0) {
    throw new AppError('Cannot delete a role that is still assigned to users', 400, {
      code: 'ROLE_IN_USE',
    });
  }

  await prisma.role.delete({ where: { id: role.id } });

  await recordAuditLog({
    userId: actor.id,
    action: 'ROLE_DELETED',
    entityType: 'Role',
    entityId: role.id,
    metadata: { roleName: role.name },
    req,
  });
}
