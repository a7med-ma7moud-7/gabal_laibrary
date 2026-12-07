import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  deleteRoleHandler,
  getRoleByIdHandler,
  listPermissionsHandler,
  listRolesHandler,
  updateRolePermissionsHandler,
} from './permissions.controller.js';
import { updateRolePermissionsSchema } from './permissions.validation.js';

const router = Router();

router.use(authenticateUser);

router.get('/roles', requirePermission('roles.view'), listRolesHandler);
router.get('/roles/:id', requirePermission('roles.view'), getRoleByIdHandler);
router.get('/roles/:id/permissions', requirePermission('roles.view'), getRoleByIdHandler);
router.put(
  '/roles/:id/permissions',
  requirePermission('roles.manage'),
  validateRequest({ body: updateRolePermissionsSchema }),
  updateRolePermissionsHandler
);
router.delete('/roles/:id', requirePermission('roles.manage'), deleteRoleHandler);

router.get('/permissions', requirePermission('roles.view'), listPermissionsHandler);

export default router;
