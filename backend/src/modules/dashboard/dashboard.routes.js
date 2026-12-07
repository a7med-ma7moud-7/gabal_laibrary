import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requireAnyPermission, requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as controller from './dashboard.controller.js';
import {
  dashboardExpensesByCategoryQuerySchema,
  dashboardInventoryAlertsQuerySchema,
  dashboardOverviewQuerySchema,
  dashboardRecentActivityQuerySchema,
  dashboardSalesByCategoryQuerySchema,
  dashboardSalesTrendQuerySchema,
  dashboardTopProductsQuerySchema,
} from './dashboard.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/overview',
  requirePermission('dashboard.view'),
  validateRequest({ query: dashboardOverviewQuerySchema }),
  controller.getOverview
);

router.get(
  '/sales-trend',
  requirePermission('dashboard.view'),
  requireAnyPermission(['sales.view', 'sales.summary.view']),
  validateRequest({ query: dashboardSalesTrendQuerySchema }),
  controller.getSalesTrend
);

router.get(
  '/top-products',
  requirePermission('dashboard.view'),
  requireAnyPermission(['sales.view', 'sales.summary.view']),
  validateRequest({ query: dashboardTopProductsQuerySchema }),
  controller.getTopProducts
);

router.get(
  '/sales-by-category',
  requirePermission('dashboard.view'),
  requireAnyPermission(['sales.view', 'sales.summary.view']),
  validateRequest({ query: dashboardSalesByCategoryQuerySchema }),
  controller.getSalesByCategory
);

router.get(
  '/inventory-alerts',
  requirePermission('dashboard.view'),
  requirePermission('inventory.view'),
  validateRequest({ query: dashboardInventoryAlertsQuerySchema }),
  controller.getInventoryAlerts
);

router.get(
  '/recent-activity',
  requirePermission('dashboard.view'),
  validateRequest({ query: dashboardRecentActivityQuerySchema }),
  controller.getRecentActivity
);

router.get(
  '/expenses-by-category',
  requirePermission('dashboard.view'),
  requireAnyPermission(['expenses.view', 'reports.financial.view']),
  validateRequest({ query: dashboardExpensesByCategoryQuerySchema }),
  controller.getExpensesByCategory
);

export default router;
