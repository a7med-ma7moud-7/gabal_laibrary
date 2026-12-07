import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createProductHandler,
  deleteProductHandler,
  getProductByIdHandler,
  listProductsHandler,
  updateProductHandler,
  updateProductStatusHandler,
} from './products.controller.js';
import {
  createProductSchema,
  listProductsQuerySchema,
  updateProductSchema,
  updateProductStatusSchema,
} from './products.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/',
  requirePermission('products.view'),
  validateRequest({ query: listProductsQuerySchema }),
  listProductsHandler
);

router.get('/:id', requirePermission('products.view'), getProductByIdHandler);

router.post(
  '/',
  requirePermission('products.create'),
  validateRequest({ body: createProductSchema }),
  createProductHandler
);

router.patch(
  '/:id',
  requirePermission('products.update'),
  validateRequest({ body: updateProductSchema }),
  updateProductHandler
);

router.patch(
  '/:id/status',
  requirePermission('products.update'),
  validateRequest({ body: updateProductStatusSchema }),
  updateProductStatusHandler
);

router.delete('/:id', requirePermission('products.delete'), deleteProductHandler);

export default router;
