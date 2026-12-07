import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function getFinancialSummaryApi(params = {}) {
  const response = await apiClient.get('/reports/financial-summary', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function getFinancialTrendsApi(params = {}) {
  const response = await apiClient.get('/reports/financial-trends', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function getExpensesByCategoryApi(params = {}) {
  const response = await apiClient.get('/reports/expenses-by-category', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function getSalesVsExpensesApi(params = {}) {
  const response = await apiClient.get('/reports/sales-vs-expenses', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function exportFinancialSummaryCsvApi(params = {}) {
  const response = await apiClient.get('/reports/financial-summary/export', {
    params: cleanParams(params),
    responseType: 'blob',
  });
  return response.data;
}
