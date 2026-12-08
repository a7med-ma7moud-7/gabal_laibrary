import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { sanitizeAuditMetadata } from '../../utils/auditLogger.js';

function formatSafeUserSummary(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email ?? null,
    roleName: user.role?.name || null,
    isActive: Boolean(user.isActive),
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
  };
}

export async function getUserActivityOverview() {
  const prisma = getPrismaClient();

  const [users, recentLogs] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      include: { role: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.auditLog.findMany({
      include: { user: { include: { role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  ]);

  const activeUsersCount = users.filter((u) => u.isActive).length;
  const inactiveUsersCount = users.filter((u) => !u.isActive).length;

  const latestLogins = users
    .filter((u) => Boolean(u.lastLoginAt))
    .sort((a, b) => new Date(b.lastLoginAt) - new Date(a.lastLoginAt))
    .slice(0, 10)
    .map(formatSafeUserSummary);

  // Aggregate most active users from recent audit trail
  const activityCounts = new Map();
  for (const log of recentLogs) {
    if (!log.userId || !log.user) continue;
    const prev = activityCounts.get(log.userId);
    if (prev) {
      prev.actionsCount += 1;
      if (new Date(log.createdAt) > new Date(prev.lastActionAt)) {
        prev.lastActionAt = log.createdAt;
      }
    } else {
      activityCounts.set(log.userId, {
        userId: log.user.id,
        fullName: log.user.fullName,
        username: log.user.username,
        roleName: log.user.role?.name || null,
        actionsCount: 1,
        lastActionAt: log.createdAt,
      });
    }
  }

  const mostActiveUsers = Array.from(activityCounts.values())
    .sort((a, b) => b.actionsCount - a.actionsCount)
    .slice(0, 10);

  return {
    summary: {
      totalUsers: users.length,
      activeUsersCount,
      inactiveUsersCount,
    },
    users: users.map(formatSafeUserSummary),
    latestLogins,
    mostActiveUsers,
  };
}

export async function getRecentUserActivity(limit = 20) {
  const prisma = getPrismaClient();
  const safeLimit = Math.min(Math.max(Number(limit || 20), 1), 100);

  const logs = await prisma.auditLog.findMany({
    include: { user: { include: { role: true } } },
    orderBy: { createdAt: 'desc' },
    take: safeLimit,
  });

  return {
    items: logs.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId ?? null,
      description: l.description ?? `${l.action} on ${l.entityType}`,
      metadata: sanitizeAuditMetadata(l.metadata),
      createdAt: l.createdAt,
      user: l.user
        ? {
            id: l.user.id,
            fullName: l.user.fullName,
            username: l.user.username,
            roleName: l.user.role?.name || null,
          }
        : null,
    })),
  };
}

export async function getUserActivityByUserId(userId, limit = 20) {
  const prisma = getPrismaClient();
  const safeLimit = Math.min(Math.max(Number(limit || 20), 1), 100);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });

  if (!user || user.deletedAt) {
    throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
  }

  const logs = await prisma.auditLog.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: safeLimit,
  });

  return {
    user: formatSafeUserSummary(user),
    recentActions: logs.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId ?? null,
      description: l.description ?? `${l.action} on ${l.entityType}`,
      metadata: sanitizeAuditMetadata(l.metadata),
      ipAddress: l.ipAddress ?? null,
      createdAt: l.createdAt,
    })),
  };
}
