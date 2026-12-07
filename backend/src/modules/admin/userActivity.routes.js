import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import * as controller from './userActivity.controller.js';

const router = Router();

router.use(authenticateUser);
router.use(requirePermission('user_activity.view'));

router.get('/overview', controller.getOverview);
router.get('/recent', controller.getRecent);
router.get('/:userId', controller.getByUserId);

export default router;
