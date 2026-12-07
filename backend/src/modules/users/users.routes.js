import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createUserHandler,
  deleteUserHandler,
  getUserByIdHandler,
  getUsersHandler,
  resetPasswordHandler,
  updateUserHandler,
  updateUserStatusHandler,
} from './users.controller.js';
import {
  createUserSchema,
  listUsersQuerySchema,
  resetPasswordSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from './users.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/',
  requirePermission('users.view'),
  validateRequest({ query: listUsersQuerySchema }),
  getUsersHandler
);

router.get('/:id', requirePermission('users.view'), getUserByIdHandler);

router.post(
  '/',
  requirePermission('users.create'),
  validateRequest({ body: createUserSchema }),
  createUserHandler
);

router.patch(
  '/:id',
  requirePermission('users.update'),
  validateRequest({ body: updateUserSchema }),
  updateUserHandler
);

router.patch(
  '/:id/status',
  requirePermission('users.update'),
  validateRequest({ body: updateUserStatusSchema }),
  updateUserStatusHandler
);

router.patch(
  '/:id/reset-password',
  requirePermission('users.update'),
  validateRequest({ body: resetPasswordSchema }),
  resetPasswordHandler
);

router.delete('/:id', requirePermission('users.delete'), deleteUserHandler);

export default router;
