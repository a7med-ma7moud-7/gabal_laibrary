import * as dashboardService from './dashboard.service.js';

export async function getOverview(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardOverview(query, req.user);
  res.json({ success: true, data });
}

export async function getSalesTrend(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardSalesTrend(query, req.user);
  res.json({ success: true, data });
}

export async function getTopProducts(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardTopProducts(query);
  res.json({ success: true, data });
}

export async function getSalesByCategory(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardSalesByCategory(query);
  res.json({ success: true, data });
}

export async function getInventoryAlerts(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardInventoryAlerts(query);
  res.json({ success: true, data });
}

export async function getRecentActivity(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardRecentActivity(query, req.user);
  res.json({ success: true, data });
}

export async function getExpensesByCategory(req, res) {
  const query = req.validatedQuery || req.query;
  const data = await dashboardService.getDashboardExpensesByCategory(query);
  res.json({ success: true, data });
}
