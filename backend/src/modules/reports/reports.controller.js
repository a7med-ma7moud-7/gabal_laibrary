import * as reportsService from './reports.service.js';

export async function getFinancialSummary(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await reportsService.getFinancialSummary(query);
  res.json({ success: true, data });
}

export async function getFinancialTrends(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await reportsService.getFinancialTrends(query);
  res.json({ success: true, data });
}

export async function getExpensesByCategory(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await reportsService.getExpensesByCategory(query);
  res.json({ success: true, data });
}

export async function getSalesVsExpenses(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await reportsService.getSalesVsExpenses(query);
  res.json({ success: true, data });
}

export async function exportFinancialSummaryCsv(req, res) {
  const query = req.validatedQuery || req.query;
  const { filename, csv } = await reportsService.exportFinancialSummaryCsv(query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}
