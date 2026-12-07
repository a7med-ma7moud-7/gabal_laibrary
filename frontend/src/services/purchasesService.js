import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function listPurchasesApi(params = {}) {
  const response = await apiClient.get('/purchases', { params: cleanParams(params) });
  return response.data.data;
}

export async function getPurchaseApi(id) {
  const response = await apiClient.get(`/purchases/${id}`);
  return response.data.data.purchase;
}

export async function createPurchaseApi(payload) {
  const response = await apiClient.post('/purchases', payload);
  return response.data.data.purchase;
}

export async function updatePurchaseApi(id, payload) {
  const response = await apiClient.patch(`/purchases/${id}`, payload);
  return response.data.data.purchase;
}

export async function receivePurchaseApi(id) {
  const response = await apiClient.post(`/purchases/${id}/receive`, {});
  return response.data.data;
}

export async function cancelPurchaseApi(id) {
  const response = await apiClient.post(`/purchases/${id}/cancel`, {});
  return response.data.data.purchase;
}
