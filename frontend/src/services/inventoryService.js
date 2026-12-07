import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function getInventoryOverviewApi() {
  const response = await apiClient.get('/inventory/overview');
  return response.data.data;
}

export async function listInventoryProductsApi(params = {}) {
  const response = await apiClient.get('/inventory/products', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function listStockMovementsApi(params = {}) {
  const response = await apiClient.get('/inventory/movements', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function getStockMovementApi(id) {
  const response = await apiClient.get(`/inventory/movements/${id}`);
  return response.data.data.movement;
}

export async function listStockAdjustmentsApi(params = {}) {
  const response = await apiClient.get('/inventory/adjustments', {
    params: cleanParams(params),
  });
  return response.data.data;
}

export async function getStockAdjustmentApi(id) {
  const response = await apiClient.get(`/inventory/adjustments/${id}`);
  return response.data.data.adjustment;
}

export async function createStockAdjustmentApi(payload) {
  const response = await apiClient.post('/inventory/adjustments', payload);
  return response.data.data.adjustment;
}

export async function reverseStockAdjustmentApi(id, payload = {}) {
  const response = await apiClient.post(`/inventory/adjustments/${id}/reverse`, payload);
  return response.data.data.adjustment;
}
