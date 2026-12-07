import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createExpenseCategoryHandler,
  deleteExpenseCategoryHandler,
  getExpenseCategoryByIdHandler,
  listExpenseCategoriesHandler,
  updateExpenseCategoryHandler,
  updateExpenseCategoryStatusHandler,
} from './expenses.controller.js';
import {
  createExpenseCategorySchema,
  listExpenseCategoriesQuerySchema,
  updateExpenseCategorySchema,
  updateExpenseCategoryStatusSchema,
} from './expenses.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/',
  requirePermission('expenses.view'),
  validateRequest({ query: listExpenseCategoriesQuerySchema }),
  listExpenseCategoriesHandler
);

router.get('/:id', requirePermission('expenses.view'), getExpenseCategoryByIdHandler);

router.post(
  '/',
  requirePermission('expenses.manage_categories'),
  validateRequest({ body: createExpenseCategorySchema }),
  createExpenseCategoryHandler
);

router.patch(
  '/:id',
  requirePermission('expenses.manage_categories'),
  validateRequest({ body: updateExpenseCategorySchema }),
  updateExpenseCategoryHandler
);

router.patch(
  '/:id/status',
  requirePermission('expenses.manage_categories'),
  validateRequest({ body: updateExpenseCategoryStatusSchema }),
  updateExpenseCategoryStatusHandler
);

router.delete('/:id', requirePermission('expenses.manage_categories'), deleteExpenseCategoryHandler);

export default router;
