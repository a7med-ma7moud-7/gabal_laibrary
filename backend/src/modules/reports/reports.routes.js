import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as controller from './reports.controller.js';
import { financialReportQuerySchema } from './reports.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/financial-summary',
  requirePermission('reports.financial.view'),
  validateRequest({ query: financialReportQuerySchema }),
  controller.getFinancialSummary
);

router.get(
  '/financial-summary/export',
  requirePermission('reports.financial.export'),
  validateRequest({ query: financialReportQuerySchema }),
  controller.exportFinancialSummaryCsv
);

router.get(
  '/financial-trends',
  requirePermission('reports.financial.view'),
  validateRequest({ query: financialReportQuerySchema }),
  controller.getFinancialTrends
);

router.get(
  '/expenses-by-category',
  requirePermission('reports.financial.view'),
  validateRequest({ query: financialReportQuerySchema }),
  controller.getExpensesByCategory
);

router.get(
  '/sales-vs-expenses',
  requirePermission('reports.financial.view'),
  validateRequest({ query: financialReportQuerySchema }),
  controller.getSalesVsExpenses
);

export default router;
