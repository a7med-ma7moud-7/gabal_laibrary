import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as controller from './auditLogs.controller.js';
import { listAuditLogsQuerySchema } from './auditLogs.validation.js';

const router = Router();

router.use(authenticateUser);

// Strictly read-only (immutable): NO POST, PUT, PATCH, or DELETE routes!
router.get(
  '/',
  requirePermission('audit_logs.view'),
  validateRequest({ query: listAuditLogsQuerySchema }),
  controller.listAuditLogs
);

router.get(
  '/export',
  requirePermission('audit_logs.export'),
  validateRequest({ query: listAuditLogsQuerySchema }),
  controller.exportAuditLogsCsv
);

router.get(
  '/:id',
  requirePermission('audit_logs.view_details'),
  controller.getAuditLogById
);

export default router;
