import { getPrismaClient } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';
import { sanitizeAuditMetadata } from '../../utils/auditLogger.js';
import { buildCsv, resolveDateRange } from '../../utils/dateRange.js';

const MAX_EXPORT_ROWS = 5000;

function buildWhereClause(query = {}) {
  const where = {};

  if (query.userId) where.userId = query.userId;
  if (query.action) where.action = query.action;
  if (query.entityType) where.entityType = query.entityType;

  if (query.startDate || query.endDate) {
    const range = resolveDateRange({
      startDate: query.startDate || '2000-01-01',
      endDate: query.endDate || '2099-12-31',
    });
    where.createdAt = {
      gte: range.startUtc,
      lt: range.endExclusiveUtc,
    };
  }

  if (query.search) {
    where.OR = [
      { action: { contains: query.search, mode: 'insensitive' } },
      { entityType: { contains: query.search, mode: 'insensitive' } },
      { entityId: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { ipAddress: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  return where;
}

function formatAuditLog(log) {
  return {
    id: log.id,
    userId: log.userId ?? null,
    user: log.user
      ? {
          id: log.user.id,
          fullName: log.user.fullName,
          username: log.user.username,
          roleName: log.user.role?.name || null,
        }
      : null,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId ?? null,
    description: log.description ?? `${log.action} on ${log.entityType}`,
    metadata: sanitizeAuditMetadata(log.metadata),
    ipAddress: log.ipAddress ?? null,
    userAgent: log.userAgent ?? null,
    createdAt: log.createdAt,
  };
}

export async function listAuditLogs(query = {}) {
  const prisma = getPrismaClient();
  const page = Number(query.page || 1);
  const limit = Math.min(Math.max(Number(query.limit || 20), 1), 100);
  const skip = (page - 1) * limit;
  const where = buildWhereClause(query);

  const [total, records] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        user: {
          include: {
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    logs: records.map(formatAuditLog),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getAuditLogById(id) {
  const prisma = getPrismaClient();
  const log = await prisma.auditLog.findUnique({
    where: { id },
    include: {
      user: {
        include: {
          role: true,
        },
      },
    },
  });

  if (!log) {
    throw new AppError('Audit log entry not found', 404, { code: 'AUDIT_LOG_NOT_FOUND' });
  }

  return formatAuditLog(log);
}

export async function exportAuditLogsCsv(query = {}) {
  const prisma = getPrismaClient();
  const where = buildWhereClause(query);

  const records = await prisma.auditLog.findMany({
    where,
    include: {
      user: { include: { role: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: MAX_EXPORT_ROWS,
  });

  const headers = [
    'Timestamp (UTC)',
    'User',
    'Username',
    'Action',
    'Entity Type',
    'Entity ID',
    'Description',
    'IP Address',
  ];

  const rows = records.map((r) => {
    const formatted = formatAuditLog(r);
    return [
      new Date(formatted.createdAt).toISOString(),
      formatted.user?.fullName || 'System',
      formatted.user?.username || '',
      formatted.action,
      formatted.entityType,
      formatted.entityId || '',
      formatted.description || '',
      formatted.ipAddress || '',
    ];
  });

  return {
    filename: `gabal-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
    csv: buildCsv(headers, rows),
  };
}
