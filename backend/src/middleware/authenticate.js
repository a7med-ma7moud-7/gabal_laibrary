import { getPrismaClient } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/token.js';

export function formatSafeUser(userRecord) {
  const permissions = (userRecord.role?.rolePermissions || [])
    .map((rp) => rp.permission?.key)
    .filter(Boolean);

  return {
    id: userRecord.id,
    fullName: userRecord.fullName,
    username: userRecord.username,
    email: userRecord.email ?? null,
    phone: userRecord.phone ?? null,
    isActive: userRecord.isActive,
    lastLoginAt: userRecord.lastLoginAt ?? null,
    createdAt: userRecord.createdAt,
    updatedAt: userRecord.updatedAt,
    role: userRecord.role
      ? {
          id: userRecord.role.id,
          name: userRecord.role.name,
          description: userRecord.role.description ?? null,
          isSystem: Boolean(userRecord.role.isSystem),
        }
      : null,
    permissions,
  };
}

export async function authenticateUser(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, {
        code: 'AUTHENTICATION_REQUIRED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required', 401, {
        code: 'AUTHENTICATION_REQUIRED',
      });
    }

    const payload = verifyAccessToken(token);
    const prisma = getPrismaClient();

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    if (!user || user.deletedAt || !user.isActive) {
      throw new AppError('Authentication required', 401, {
        code: 'ACCOUNT_UNAVAILABLE',
      });
    }

    req.user = formatSafeUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
}
