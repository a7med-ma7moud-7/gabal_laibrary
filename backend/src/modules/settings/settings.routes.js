import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as controller from './settings.controller.js';
import { validateSettingsPayloadSchema } from './settings.validation.js';

const router = Router();

router.use(authenticateUser);

router.get('/', requirePermission('settings.view'), controller.getAllSettings);

router.post(
  '/validate',
  requirePermission('settings.view'),
  validateRequest({ body: validateSettingsPayloadSchema }),
  controller.validateSettings
);

router.get('/:category', requirePermission('settings.view'), controller.getSettingsByCategory);

// Per-category permission is enforced inside updateSettingsByCategory
router.put('/:category', controller.updateSettingsByCategory);

export default router;
