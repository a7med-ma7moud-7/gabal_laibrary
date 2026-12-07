import { sendSuccess } from '../../utils/apiResponse.js';
import {
  deleteRole,
  getRoleById,
  listPermissions,
  listRoles,
  updateRolePermissions,
} from './permissions.service.js';

export async function listRolesHandler(_req, res, next) {
  try {
    const roles = await listRoles();
    return sendSuccess(res, {
      message: 'Roles retrieved successfully',
      data: { roles },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getRoleByIdHandler(req, res, next) {
  try {
    const role = await getRoleById(req.params.id);
    return sendSuccess(res, {
      message: 'Role details retrieved successfully',
      data: { role },
    });
  } catch (error) {
    return next(error);
  }
}

export async function listPermissionsHandler(_req, res, next) {
  try {
    const permissions = await listPermissions();
    return sendSuccess(res, {
      message: 'Permissions retrieved successfully',
      data: { permissions },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateRolePermissionsHandler(req, res, next) {
  try {
    const role = await updateRolePermissions(req.params.id, req.body.permissionIds, req.user, req);
    return sendSuccess(res, {
      message: 'Role permissions updated successfully',
      data: { role },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteRoleHandler(req, res, next) {
  try {
    await deleteRole(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Role deleted successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}
