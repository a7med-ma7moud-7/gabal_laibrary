import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function searchPosProductsApi(params = {}) {
  const response = await apiClient.get('/pos/products', { params: cleanParams(params) });
  return response.data.data;
}

export async function checkoutPosApi(payload) {
  const response = await apiClient.post('/pos/checkout', payload);
  return response.data.data.sale;
}

export async function listSalesApi(params = {}) {
  const response = await apiClient.get('/sales', { params: cleanParams(params) });
  return response.data.data;
}

export async function getSalesSummaryApi(params = {}) {
  const response = await apiClient.get('/sales/summary', { params: cleanParams(params) });
  return response.data.data;
}

export async function getSaleApi(id) {
  const response = await apiClient.get(`/sales/${id}`);
  return response.data.data.sale;
}

export async function getSaleReceiptApi(id) {
  const response = await apiClient.get(`/sales/${id}/receipt`);
  return response.data.data.receipt;
}

export async function cancelSaleApi(id, cancellationReason) {
  const response = await apiClient.post(`/sales/${id}/cancel`, { cancellationReason });
  return response.data.data.sale;
}
