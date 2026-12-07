import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createAdjustmentHandler,
  getAdjustmentByIdHandler,
  getMovementByIdHandler,
  getOverviewHandler,
  listAdjustmentsHandler,
  listInventoryProductsHandler,
  listMovementsHandler,
  reverseAdjustmentHandler,
} from './inventory.controller.js';
import {
  createAdjustmentSchema,
  listAdjustmentsQuerySchema,
  listInventoryProductsQuerySchema,
  listMovementsQuerySchema,
  reverseAdjustmentSchema,
} from './inventory.validation.js';

const router = Router();

router.use(authenticateUser);

router.get('/overview', requirePermission('inventory.view'), getOverviewHandler);

router.get(
  '/products',
  requirePermission('inventory.view'),
  validateRequest({ query: listInventoryProductsQuerySchema }),
  listInventoryProductsHandler
);

router.get(
  '/movements',
  requirePermission('inventory.movements.view'),
  validateRequest({ query: listMovementsQuerySchema }),
  listMovementsHandler
);

router.get('/movements/:id', requirePermission('inventory.movements.view'), getMovementByIdHandler);

router.get(
  '/adjustments',
  requirePermission('inventory.adjustments.view'),
  validateRequest({ query: listAdjustmentsQuerySchema }),
  listAdjustmentsHandler
);

router.get(
  '/adjustments/:id',
  requirePermission('inventory.adjustments.view'),
  getAdjustmentByIdHandler
);

router.post(
  '/adjustments',
  requirePermission('inventory.adjustments.create'),
  validateRequest({ body: createAdjustmentSchema }),
  createAdjustmentHandler
);

router.post(
  '/adjustments/:id/reverse',
  requirePermission('inventory.adjustments.manage'),
  validateRequest({ body: reverseAdjustmentSchema }),
  reverseAdjustmentHandler
);

export default router;
