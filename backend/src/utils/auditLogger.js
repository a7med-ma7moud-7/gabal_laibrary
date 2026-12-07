import { getPrismaClient } from '../config/database.js';
import { env } from '../config/env.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'confirmpassword',
  'currentpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'tokenhash',
  'secret',
  'apikey',
  'authorization',
  'cookie',
  'jwt',
  'databaseurl',
  'creditcard',
  'cvv',
]);

export function sanitizeAuditMetadata(input) {
  if (input === null || input === undefined) return null;
  if (typeof input !== 'object') return null;

  if (Array.isArray(input)) {
    return input.map((item) =>
      item && typeof item === 'object' ? sanitizeAuditMetadata(item) : item
    );
  }

  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      SENSITIVE_KEYS.has(normalized) ||
      normalized.includes('password') ||
      normalized.includes('secret') ||
      normalized.includes('token')
    ) {
      clean[key] = '[REDACTED]';
      continue;
    }
    if (value && typeof value === 'object') {
      clean[key] = sanitizeAuditMetadata(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export function extractRequestContext(req) {
  if (!req) return { ipAddress: null, userAgent: null };

  const forwarded = req.headers?.['x-forwarded-for'];
  const ipAddress = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || req.socket?.remoteAddress || null;

  const userAgent = req.headers?.['user-agent']?.slice(0, 512) || null;

  return { ipAddress, userAgent };
}

export async function recordAuditLog({
  userId = null,
  action,
  entityType,
  entityId = null,
  description = null,
  metadata = null,
  req = null,
  tx = null,
}) {
  try {
    const db = tx || getPrismaClient();
    const { ipAddress, userAgent } = extractRequestContext(req);

    await db.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        description,
        metadata: sanitizeAuditMetadata(metadata),
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    if (!env.isProduction) {
      console.error('Audit log write failed:', error.message);
    }
  }
}
