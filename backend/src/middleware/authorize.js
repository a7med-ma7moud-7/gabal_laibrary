import { AppError } from '../utils/AppError.js';

export function requirePermission(permissionKey) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError('Authentication required', 401, {
          code: 'AUTHENTICATION_REQUIRED',
        })
      );
    }

    const userPermissions = req.user.permissions || [];
    if (!userPermissions.includes(permissionKey)) {
      return next(
        new AppError('You do not have permission to perform this action', 403, {
          code: 'FORBIDDEN',
        })
      );
    }

    return next();
  };
}

export function requireAnyPermission(permissionKeys = []) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError('Authentication required', 401, {
          code: 'AUTHENTICATION_REQUIRED',
        })
      );
    }

    const userPermissions = req.user.permissions || [];
    const allowed = permissionKeys.some((key) => userPermissions.includes(key));
    if (!allowed) {
      return next(
        new AppError('You do not have permission to perform this action', 403, {
          code: 'FORBIDDEN',
        })
      );
    }

    return next();
  };
}

export function requireRole(roleName) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError('Authentication required', 401, {
          code: 'AUTHENTICATION_REQUIRED',
        })
      );
    }

    if (req.user.role?.name !== roleName) {
      return next(
        new AppError('You do not have permission to perform this action', 403, {
          code: 'FORBIDDEN',
        })
      );
    }

    return next();
  };
}
