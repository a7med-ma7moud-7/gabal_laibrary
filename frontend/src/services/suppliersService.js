import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function listSuppliersApi(params = {}) {
  const response = await apiClient.get('/suppliers', { params: cleanParams(params) });
  return response.data.data;
}

export async function getSupplierApi(id) {
  const response = await apiClient.get(`/suppliers/${id}`);
  return response.data.data.supplier;
}

export async function createSupplierApi(payload) {
  const response = await apiClient.post('/suppliers', payload);
  return response.data.data.supplier;
}

export async function updateSupplierApi(id, payload) {
  const response = await apiClient.patch(`/suppliers/${id}`, payload);
  return response.data.data.supplier;
}

export async function updateSupplierStatusApi(id, isActive) {
  const response = await apiClient.patch(`/suppliers/${id}/status`, { isActive });
  return response.data.data.supplier;
}

export async function deleteSupplierApi(id) {
  const response = await apiClient.delete(`/suppliers/${id}`);
  return response.data;
}

export async function listSupplierPurchasesApi(id, params = {}) {
  const response = await apiClient.get(`/suppliers/${id}/purchases`, {
    params: cleanParams(params),
  });
  return response.data.data;
}
