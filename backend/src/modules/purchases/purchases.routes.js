import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  cancelPurchaseHandler,
  createPurchaseHandler,
  getPurchaseByIdHandler,
  listPurchasesHandler,
  receivePurchaseHandler,
  updatePurchaseHandler,
} from './purchases.controller.js';
import {
  createPurchaseSchema,
  listPurchasesQuerySchema,
  updatePurchaseSchema,
} from './purchases.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/',
  requirePermission('purchases.view'),
  validateRequest({ query: listPurchasesQuerySchema }),
  listPurchasesHandler
);

router.get('/:id', requirePermission('purchases.view'), getPurchaseByIdHandler);

router.post(
  '/',
  requirePermission('purchases.create'),
  validateRequest({ body: createPurchaseSchema }),
  createPurchaseHandler
);

router.patch(
  '/:id',
  requirePermission('purchases.update'),
  validateRequest({ body: updatePurchaseSchema }),
  updatePurchaseHandler
);

router.post('/:id/receive', requirePermission('purchases.receive'), receivePurchaseHandler);

router.post('/:id/cancel', requirePermission('purchases.cancel'), cancelPurchaseHandler);

export default router;
