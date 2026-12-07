import * as auditLogsService from './auditLogs.service.js';

export async function listAuditLogs(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await auditLogsService.listAuditLogs(query);
  res.json({ success: true, data });
}

export async function getAuditLogById(req, res) {
  const log = await auditLogsService.getAuditLogById(req.params.id);
  res.json({ success: true, data: { log } });
}

export async function exportAuditLogsCsv(req, res) {
  const query = req.validatedQuery || req.query;
  const { filename, csv } = await auditLogsService.exportAuditLogsCsv(query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}
