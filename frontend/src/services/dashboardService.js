import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function getDashboardOverviewApi(params = {}) {
  const res = await apiClient.get('/dashboard/overview', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardSalesTrendApi(params = {}) {
  const res = await apiClient.get('/dashboard/sales-trend', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardTopProductsApi(params = {}) {
  const res = await apiClient.get('/dashboard/top-products', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardSalesByCategoryApi(params = {}) {
  const res = await apiClient.get('/dashboard/sales-by-category', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardInventoryAlertsApi(params = {}) {
  const res = await apiClient.get('/dashboard/inventory-alerts', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardRecentActivityApi(params = {}) {
  const res = await apiClient.get('/dashboard/recent-activity', { params: cleanParams(params) });
  return res.data.data;
}

export async function getDashboardExpensesByCategoryApi(params = {}) {
  const res = await apiClient.get('/dashboard/expenses-by-category', { params: cleanParams(params) });
  return res.data.data;
}
