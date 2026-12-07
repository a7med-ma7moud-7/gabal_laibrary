import bcrypt from 'bcryptjs';
import { getPrismaClient } from '../../config/database.js';
import { formatSafeUser } from '../../middleware/authenticate.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../utils/auditLogger.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/token.js';

const USER_WITH_PERMISSIONS_INCLUDE = {
  role: {
    include: {
      rolePermissions: {
        include: { permission: true },
      },
    },
  },
};

export async function loginUser({ username, password }, req) {
  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({
    where: { username },
    include: USER_WITH_PERMISSIONS_INCLUDE,
  });

  if (!user || user.deletedAt) {
    await recordAuditLog({
      userId: null,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      metadata: { username, reason: 'invalid_credentials' },
      req,
    });
    throw new AppError('Invalid username or password', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await recordAuditLog({
      userId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'User',
      entityId: user.id,
      metadata: { username, reason: 'invalid_password' },
      req,
    });
    throw new AppError('Invalid username or password', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  if (!user.isActive) {
    await recordAuditLog({
      userId: user.id,
      action: 'AUTH_LOGIN_BLOCKED_INACTIVE',
      entityType: 'User',
      entityId: user.id,
      metadata: { username },
      req,
    });
    throw new AppError('Your account is deactivated. Please contact an administrator.', 403, {
      code: 'ACCOUNT_INACTIVE',
    });
  }

  const accessToken = signAccessToken({
    userId: user.id,
    role: user.role.name,
  });

  const { token: refreshToken, tokenHash, expiresAt } = signRefreshToken({
    userId: user.id,
  });

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });
  });

  await recordAuditLog({
    userId: user.id,
    action: 'AUTH_LOGIN_SUCCESS',
    entityType: 'User',
    entityId: user.id,
    metadata: { username: user.username, role: user.role.name },
    req,
  });

  const safeUser = formatSafeUser({ ...user, lastLoginAt: now });

  return {
    user: safeUser,
    accessToken,
    refreshToken,
  };
}

export async function refreshUserSession(rawRefreshToken, req) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is missing', 401, {
      code: 'REFRESH_TOKEN_MISSING',
    });
  }

  const payload = verifyRefreshToken(rawRefreshToken);
  const incomingHash = hashToken(rawRefreshToken);
  const prisma = getPrismaClient();

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash: incomingHash },
  });

  if (!storedToken || storedToken.userId !== payload.sub) {
    throw new AppError('Invalid refresh token', 401, {
      code: 'INVALID_REFRESH_TOKEN',
    });
  }

  // Reuse detection: if an already-revoked token is replayed, revoke all user sessions
  if (storedToken.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      userId: storedToken.userId,
      action: 'SECURITY_REFRESH_TOKEN_REUSE',
      entityType: 'RefreshToken',
      entityId: storedToken.id,
      metadata: { reason: 'revoked_token_reused' },
      req,
    });

    throw new AppError('Session revoked due to security check. Please sign in again.', 401, {
      code: 'TOKEN_REUSE_DETECTED',
    });
  }

  if (new Date(storedToken.expiresAt) <= new Date()) {
    throw new AppError('Refresh token expired', 401, {
      code: 'REFRESH_TOKEN_EXPIRED',
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: storedToken.userId },
    include: USER_WITH_PERMISSIONS_INCLUDE,
  });

  if (!user || user.deletedAt || !user.isActive) {
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });
    throw new AppError('Account is no longer active', 401, {
      code: 'ACCOUNT_UNAVAILABLE',
    });
  }

  const accessToken = signAccessToken({
    userId: user.id,
    role: user.role.name,
  });

  const {
    token: newRefreshToken,
    tokenHash: newTokenHash,
    expiresAt: newExpiresAt,
  } = signRefreshToken({ userId: user.id });

  await prisma.$transaction(async (tx) => {
    const created = await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: newTokenHash,
        expiresAt: newExpiresAt,
      },
    });

    await tx.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenId: created.id,
      },
    });
  });

  return {
    user: formatSafeUser(user),
    accessToken,
    refreshToken: newRefreshToken,
  };
}

export async function logoutUser(rawRefreshToken, req) {
  if (!rawRefreshToken) {
    return;
  }

  const prisma = getPrismaClient();
  const tokenHash = hashToken(rawRefreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
  });

  if (storedToken && !storedToken.revokedAt) {
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      userId: storedToken.userId,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: storedToken.userId,
      req,
    });
  }
}
