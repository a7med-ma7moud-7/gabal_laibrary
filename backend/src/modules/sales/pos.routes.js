import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { checkoutHandler, searchPosProductsHandler } from './sales.controller.js';
import { checkoutSchema, posProductsQuerySchema } from './sales.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/products',
  requirePermission('pos.product.search'),
  validateRequest({ query: posProductsQuerySchema }),
  searchPosProductsHandler
);

router.post(
  '/checkout',
  requirePermission('pos.checkout'),
  validateRequest({ body: checkoutSchema }),
  checkoutHandler
);

export default router;
