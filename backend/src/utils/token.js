import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export const REFRESH_COOKIE_NAME = 'gabal_refresh_token';

function getAccessSecret() {
  const secret = process.env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 16) {
    throw new AppError('Authentication service is not configured', 500, {
      code: 'AUTH_CONFIG_ERROR',
    });
  }
  return secret;
}

function getRefreshSecret() {
  const secret = process.env.REFRESH_TOKEN_SECRET || env.REFRESH_TOKEN_SECRET;
  if (!secret || secret.length < 16) {
    throw new AppError('Authentication service is not configured', 500, {
      code: 'AUTH_CONFIG_ERROR',
    });
  }
  return secret;
}

export function parseDurationToMs(duration = '7d') {
  const match = String(duration)
    .trim()
    .match(/^(\d+)([smhd])$/i);

  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return amount * multipliers[unit];
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function signAccessToken({ userId, role }) {
  return jwt.sign({ sub: userId, role, type: 'access' }, getAccessSecret(), {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || env.JWT_ACCESS_EXPIRES_IN,
  });
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, getAccessSecret());
    if (payload.type !== 'access' || !payload.sub) {
      throw new Error('Invalid token type');
    }
    return payload;
  } catch {
    throw new AppError('Invalid or expired access token', 401, {
      code: 'INVALID_ACCESS_TOKEN',
    });
  }
}

export function signRefreshToken({ userId }) {
  const jti = crypto.randomUUID();
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || env.REFRESH_TOKEN_EXPIRES_IN;
  const token = jwt.sign({ sub: userId, jti, type: 'refresh' }, getRefreshSecret(), {
    expiresIn,
  });
  const expiresAt = new Date(Date.now() + parseDurationToMs(expiresIn));

  return { token, tokenHash: hashToken(token), expiresAt, jti };
}

export function verifyRefreshToken(token) {
  try {
    const payload = jwt.verify(token, getRefreshSecret());
    if (payload.type !== 'refresh' || !payload.sub) {
      throw new Error('Invalid token type');
    }
    return payload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, {
      code: 'INVALID_REFRESH_TOKEN',
    });
  }
}

export function getRefreshCookieOptions() {
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || env.REFRESH_TOKEN_EXPIRES_IN;
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: parseDurationToMs(expiresIn),
  };
}
