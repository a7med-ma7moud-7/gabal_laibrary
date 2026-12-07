import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createExpenseHandler,
  exportExpensesCsvHandler,
  getExpenseByIdHandler,
  listExpensesHandler,
  updateExpenseHandler,
  voidExpenseHandler,
} from './expenses.controller.js';
import {
  createExpenseSchema,
  listExpensesQuerySchema,
  updateExpenseSchema,
  voidExpenseSchema,
} from './expenses.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/export',
  requirePermission('reports.financial.export'),
  validateRequest({ query: listExpensesQuerySchema }),
  exportExpensesCsvHandler
);

router.get(
  '/',
  requirePermission('expenses.view'),
  validateRequest({ query: listExpensesQuerySchema }),
  listExpensesHandler
);

router.get('/:id', requirePermission('expenses.view'), getExpenseByIdHandler);

router.post(
  '/',
  requirePermission('expenses.create'),
  validateRequest({ body: createExpenseSchema }),
  createExpenseHandler
);

router.patch(
  '/:id',
  requirePermission('expenses.update'),
  validateRequest({ body: updateExpenseSchema }),
  updateExpenseHandler
);

router.post(
  '/:id/void',
  requirePermission('expenses.void'),
  validateRequest({ body: voidExpenseSchema }),
  voidExpenseHandler
);

export default router;
