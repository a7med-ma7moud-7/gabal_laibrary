import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

// Expense Categories
export async function listExpenseCategoriesApi(params = {}) {
  const response = await apiClient.get('/expense-categories', { params: cleanParams(params) });
  return response.data.data.categories;
}

export async function createExpenseCategoryApi(payload) {
  const response = await apiClient.post('/expense-categories', payload);
  return response.data.data.category;
}

export async function updateExpenseCategoryApi(id, payload) {
  const response = await apiClient.patch(`/expense-categories/${id}`, payload);
  return response.data.data.category;
}

export async function updateExpenseCategoryStatusApi(id, isActive) {
  const response = await apiClient.patch(`/expense-categories/${id}/status`, { isActive });
  return response.data.data.category;
}

export async function deleteExpenseCategoryApi(id) {
  await apiClient.delete(`/expense-categories/${id}`);
}

// Operating Expenses
export async function listExpensesApi(params = {}) {
  const response = await apiClient.get('/expenses', { params: cleanParams(params) });
  return response.data.data;
}

export async function getExpenseApi(id) {
  const response = await apiClient.get(`/expenses/${id}`);
  return response.data.data.expense;
}

export async function createExpenseApi(payload) {
  const response = await apiClient.post('/expenses', payload);
  return response.data.data.expense;
}

export async function updateExpenseApi(id, payload) {
  const response = await apiClient.patch(`/expenses/${id}`, payload);
  return response.data.data.expense;
}

export async function voidExpenseApi(id, voidReason) {
  const response = await apiClient.post(`/expenses/${id}/void`, { voidReason });
  return response.data.data.expense;
}

export async function exportExpensesCsvApi(params = {}) {
  const response = await apiClient.get('/expenses/export', {
    params: cleanParams(params),
    responseType: 'blob',
  });
  return response.data;
}
