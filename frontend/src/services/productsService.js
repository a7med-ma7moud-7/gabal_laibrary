import { apiClient } from './api.js';

export async function listProductsApi(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/products', { params: cleanParams });
  return response.data.data;
}

export async function getProductApi(id) {
  const response = await apiClient.get(`/products/${id}`);
  return response.data.data.product;
}

export async function createProductApi(payload) {
  const response = await apiClient.post('/products', payload);
  return response.data.data.product;
}

export async function updateProductApi(id, payload) {
  const response = await apiClient.patch(`/products/${id}`, payload);
  return response.data.data.product;
}

export async function updateProductStatusApi(id, isActive) {
  const response = await apiClient.patch(`/products/${id}/status`, { isActive });
  return response.data.data.product;
}

export async function deleteProductApi(id) {
  const response = await apiClient.delete(`/products/${id}`);
  return response.data;
}
