import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  getCategoryByIdHandler,
  getCategoryTreeHandler,
  listCategoriesHandler,
  updateCategoryHandler,
  updateCategoryStatusHandler,
} from './categories.controller.js';
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  treeQuerySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
} from './categories.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/tree',
  requirePermission('categories.view'),
  validateRequest({ query: treeQuerySchema }),
  getCategoryTreeHandler
);

router.get(
  '/',
  requirePermission('categories.view'),
  validateRequest({ query: listCategoriesQuerySchema }),
  listCategoriesHandler
);

router.get('/:id', requirePermission('categories.view'), getCategoryByIdHandler);

router.post(
  '/',
  requirePermission('categories.create'),
  validateRequest({ body: createCategorySchema }),
  createCategoryHandler
);

router.patch(
  '/:id',
  requirePermission('categories.update'),
  validateRequest({ body: updateCategorySchema }),
  updateCategoryHandler
);

router.patch(
  '/:id/status',
  requirePermission('categories.update'),
  validateRequest({ body: updateCategoryStatusSchema }),
  updateCategoryStatusHandler
);

router.delete('/:id', requirePermission('categories.delete'), deleteCategoryHandler);

export default router;
