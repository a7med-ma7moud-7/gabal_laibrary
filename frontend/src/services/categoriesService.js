import { apiClient } from './api.js';

export async function listCategoriesApi(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const response = await apiClient.get('/categories', { params: cleanParams });
  return response.data.data;
}

export async function getCategoryTreeApi({ activeOnly = false } = {}) {
  const response = await apiClient.get('/categories/tree', {
    params: activeOnly ? { activeOnly: 'true' } : undefined,
  });
  return response.data.data.tree;
}

export async function getCategoryApi(id) {
  const response = await apiClient.get(`/categories/${id}`);
  return response.data.data.category;
}

export async function createCategoryApi(payload) {
  const response = await apiClient.post('/categories', payload);
  return response.data.data.category;
}

export async function updateCategoryApi(id, payload) {
  const response = await apiClient.patch(`/categories/${id}`, payload);
  return response.data.data.category;
}

export async function updateCategoryStatusApi(id, isActive) {
  const response = await apiClient.patch(`/categories/${id}/status`, { isActive });
  return response.data.data.category;
}

export async function deleteCategoryApi(id) {
  const response = await apiClient.delete(`/categories/${id}`);
  return response.data;
}
