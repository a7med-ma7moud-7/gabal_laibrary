import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again later.',
      error: {
        code: 'RATE_LIMITED',
      },
    });
  },
});

export function csrfProtection(req, _res, next) {
  // Require custom non-simple header for cookie-authenticated endpoints
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'XMLHttpRequest') {
    return next(
      new AppError('Invalid request header', 403, {
        code: 'CSRF_CHECK_FAILED',
      })
    );
  }

  // Validate Origin when present against CORS allowlist (or same host)
  const origin = req.headers.origin;
  if (origin) {
    const requestHost = req.headers.host;
    const isAllowedOrigin = env.allowedOrigins.includes(origin);
    let isSameHost = false;
    if (requestHost) {
      try {
        isSameHost = new URL(origin).host === requestHost;
      } catch {
        isSameHost = false;
      }
    }

    if (!isAllowedOrigin && !isSameHost) {
      return next(
        new AppError('Cross-site request blocked', 403, {
          code: 'CSRF_ORIGIN_BLOCKED',
        })
      );
    }
  }

  return next();
}
