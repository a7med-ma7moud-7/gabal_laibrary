import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createUser,
  getUserById,
  listUsers,
  resetUserPassword,
  softDeleteUser,
  updateUser,
  updateUserStatus,
} from './users.service.js';

export async function getUsersHandler(req, res, next) {
  try {
    const result = await listUsers(req.query);
    return sendSuccess(res, {
      message: 'Users retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getUserByIdHandler(req, res, next) {
  try {
    const user = await getUserById(req.params.id);
    return sendSuccess(res, {
      message: 'User retrieved successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createUserHandler(req, res, next) {
  try {
    const user = await createUser(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'User created successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateUserHandler(req, res, next) {
  try {
    const user = await updateUser(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'User updated successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateUserStatusHandler(req, res, next) {
  try {
    const user = await updateUserStatus(req.params.id, req.body.isActive, req.user, req);
    return sendSuccess(res, {
      message: user.isActive ? 'User activated successfully' : 'User deactivated successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function resetPasswordHandler(req, res, next) {
  try {
    await resetUserPassword(req.params.id, req.body.newPassword, req.user, req);
    return sendSuccess(res, {
      message: 'Password reset successfully. User must sign in again.',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteUserHandler(req, res, next) {
  try {
    await softDeleteUser(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'User deactivated and removed successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}
