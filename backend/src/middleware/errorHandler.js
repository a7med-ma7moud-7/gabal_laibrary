import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return sendError(res, {
      statusCode: 400,
      message: 'Validation failed',
      error: {
        code: 'VALIDATION_ERROR',
        details: err.flatten().fieldErrors,
      },
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Invalid JSON payload',
      error: {
        code: 'INVALID_JSON',
      },
    });
  }

  if (err?.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
    return sendError(res, {
      statusCode: 409,
      message: `A record with this ${target} already exists`,
      error: {
        code: 'UNIQUE_CONSTRAINT_VIOLATION',
      },
    });
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      error: {
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (!env.isProduction) {
    console.error('Unhandled error:', err);
  } else {
    console.error('Unhandled error:', err?.message || 'Unexpected error');
  }

  return sendError(res, {
    statusCode: 500,
    message: env.isProduction ? 'Internal server error' : err?.message || 'Internal server error',
    error: {
      code: 'INTERNAL_SERVER_ERROR',
    },
  });
}
