import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createSupplierHandler,
  deleteSupplierHandler,
  getSupplierByIdHandler,
  listSupplierPurchasesHandler,
  listSuppliersHandler,
  updateSupplierHandler,
  updateSupplierStatusHandler,
} from './suppliers.controller.js';
import {
  createSupplierSchema,
  listSuppliersQuerySchema,
  supplierPurchasesQuerySchema,
  updateSupplierSchema,
  updateSupplierStatusSchema,
} from './suppliers.validation.js';

const router = Router();

router.use(authenticateUser);

router.get(
  '/',
  requirePermission('suppliers.view'),
  validateRequest({ query: listSuppliersQuerySchema }),
  listSuppliersHandler
);

router.get('/:id', requirePermission('suppliers.view'), getSupplierByIdHandler);

router.get(
  '/:id/purchases',
  requirePermission('suppliers.view'),
  validateRequest({ query: supplierPurchasesQuerySchema }),
  listSupplierPurchasesHandler
);

router.post(
  '/',
  requirePermission('suppliers.create'),
  validateRequest({ body: createSupplierSchema }),
  createSupplierHandler
);

router.patch(
  '/:id',
  requirePermission('suppliers.update'),
  validateRequest({ body: updateSupplierSchema }),
  updateSupplierHandler
);

router.patch(
  '/:id/status',
  requirePermission('suppliers.manage_status'),
  validateRequest({ body: updateSupplierStatusSchema }),
  updateSupplierStatusHandler
);

router.delete('/:id', requirePermission('suppliers.delete'), deleteSupplierHandler);

export default router;
