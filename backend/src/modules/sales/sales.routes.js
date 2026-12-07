import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  cancelSaleHandler,
  getSaleByIdHandler,
  getSaleReceiptHandler,
  getSalesSummaryHandler,
  listSalesHandler,
} from './sales.controller.js';
import {
  cancelSaleSchema,
  listSalesQuerySchema,
  salesSummaryQuerySchema,
} from './sales.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/summary',
  requirePermission('sales.summary.view'),
  validateRequest({ query: salesSummaryQuerySchema }),
  getSalesSummaryHandler
);

router.get(
  '/',
  requirePermission('sales.view'),
  validateRequest({ query: listSalesQuerySchema }),
  listSalesHandler
);

router.get('/:id/receipt', requirePermission('sales.receipt.print'), getSaleReceiptHandler);

router.get('/:id', requirePermission('sales.view_details'), getSaleByIdHandler);

router.post(
  '/:id/cancel',
  requirePermission('sales.cancel'),
  validateRequest({ body: cancelSaleSchema }),
  cancelSaleHandler
);

export default router;
