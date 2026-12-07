import bcrypt from 'bcryptjs';
import { getPrismaClient } from '../../config/database.js';
import { formatSafeUser } from '../../middleware/authenticate.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';

const BCRYPT_ROUNDS = 12;

const USER_INCLUDE = {
  role: {
    include: {
      rolePermissions: {
        include: { permission: true },
      },
    },
  },
};

async function ensureNotLastActiveAdmin(prisma, targetUser) {
  if (targetUser.role?.name !== 'ADMIN' || !targetUser.isActive) {
    return;
  }

  const otherActiveAdmins = await prisma.user.count({
    where: {
      id: { not: targetUser.id },
      isActive: true,
      deletedAt: null,
      role: { name: 'ADMIN' },
    },
  });

  if (otherActiveAdmins === 0) {
    throw new AppError('Cannot deactivate, delete, or demote the last active Admin account', 400, {
      code: 'LAST_ACTIVE_ADMIN_PROTECTED',
    });
  }
}

export async function listUsers({ page = 1, limit = 10, search, roleId, isActive }) {
  const prisma = getPrismaClient();

  const where = {
    deletedAt: null,
  };

  if (roleId) {
    where.roleId = roleId;
  }

  if (typeof isActive === 'boolean') {
    where.isActive = isActive;
  }

  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { username: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, records] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: USER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: records.map(formatSafeUser),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUserById(userId) {
  const prisma = getPrismaClient();
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: USER_INCLUDE,
  });

  if (!user) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  return formatSafeUser(user);
}

export async function createUser(data, actor, req) {
  const prisma = getPrismaClient();

  const role = await prisma.role.findUnique({ where: { id: data.roleId } });
  if (!role) {
    throw new AppError('Selected role does not exist', 400, { code: 'INVALID_ROLE' });
  }

  const existingUsername = await prisma.user.findUnique({
    where: { username: data.username },
  });
  if (existingUsername) {
    throw new AppError('Username is already in use', 409, { code: 'DUPLICATE_USERNAME' });
  }

  if (data.email) {
    const existingEmail = await prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingEmail) {
      throw new AppError('Email address is already in use', 409, { code: 'DUPLICATE_EMAIL' });
    }
  }

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  const created = await prisma.user.create({
    data: {
      fullName: data.fullName,
      username: data.username,
      email: data.email ?? null,
      phone: data.phone ?? null,
      passwordHash,
      roleId: role.id,
      isActive: data.isActive ?? true,
    },
    include: USER_INCLUDE,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: created.id,
    metadata: {
      username: created.username,
      role: role.name,
      isActive: created.isActive,
    },
    req,
  });

  return formatSafeUser(created);
}

export async function updateUser(userId, data, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: USER_INCLUDE,
  });

  if (!existing) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  if (data.username && data.username !== existing.username) {
    const duplicate = await prisma.user.findUnique({ where: { username: data.username } });
    if (duplicate) {
      throw new AppError('Username is already in use', 409, { code: 'DUPLICATE_USERNAME' });
    }
  }

  if (data.email !== undefined && data.email !== null && data.email !== existing.email) {
    const duplicate = await prisma.user.findUnique({ where: { email: data.email } });
    if (duplicate) {
      throw new AppError('Email address is already in use', 409, { code: 'DUPLICATE_EMAIL' });
    }
  }

  let nextRole = existing.role;
  if (data.roleId && data.roleId !== existing.roleId) {
    nextRole = await prisma.role.findUnique({ where: { id: data.roleId } });
    if (!nextRole) {
      throw new AppError('Selected role does not exist', 400, { code: 'INVALID_ROLE' });
    }
  }

  const isDeactivating = data.isActive === false && existing.isActive;
  const isDemotingAdmin = existing.role.name === 'ADMIN' && nextRole.name !== 'ADMIN';

  if (isDeactivating && existing.id === actor.id) {
    throw new AppError('You cannot deactivate your own account', 400, {
      code: 'SELF_DEACTIVATION_FORBIDDEN',
    });
  }

  if (isDeactivating || isDemotingAdmin) {
    await ensureNotLastActiveAdmin(prisma, existing);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: existing.id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.username !== undefined ? { username: data.username } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.roleId !== undefined ? { roleId: data.roleId } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      include: USER_INCLUDE,
    });

    if (isDeactivating) {
      await tx.refreshToken.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return user;
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: updated.id,
    metadata: {
      updatedFields: Object.keys(data),
      role: updated.role.name,
      isActive: updated.isActive,
    },
    req,
  });

  return formatSafeUser(updated);
}

export async function updateUserStatus(userId, isActive, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: USER_INCLUDE,
  });

  if (!existing) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  if (!isActive && existing.id === actor.id) {
    throw new AppError('You cannot deactivate your own account', 400, {
      code: 'SELF_DEACTIVATION_FORBIDDEN',
    });
  }

  if (!isActive) {
    await ensureNotLastActiveAdmin(prisma, existing);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: existing.id },
      data: { isActive },
      include: USER_INCLUDE,
    });

    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return user;
  });

  await recordAuditLog({
    userId: actor.id,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: updated.id,
    metadata: { username: updated.username, isActive },
    req,
  });

  return formatSafeUser(updated);
}

export async function resetUserPassword(userId, newPassword, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.id },
      data: { passwordHash },
    });

    await tx.refreshToken.updateMany({
      where: { userId: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'USER_PASSWORD_RESET',
    entityType: 'User',
    entityId: existing.id,
    metadata: { targetUsername: existing.username },
    req,
  });
}

export async function softDeleteUser(userId, actor, req) {
  const prisma = getPrismaClient();

  const existing = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: USER_INCLUDE,
  });

  if (!existing) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  if (existing.id === actor.id) {
    throw new AppError('You cannot delete your own account', 400, {
      code: 'SELF_DELETION_FORBIDDEN',
    });
  }

  await ensureNotLastActiveAdmin(prisma, existing);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.id },
      data: {
        isActive: false,
        deletedAt: now,
      },
    });

    await tx.refreshToken.updateMany({
      where: { userId: existing.id, revokedAt: null },
      data: { revokedAt: now },
    });
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'USER_SOFT_DELETED',
    entityType: 'User',
    entityId: existing.id,
    metadata: { username: existing.username },
    req,
  });
}
