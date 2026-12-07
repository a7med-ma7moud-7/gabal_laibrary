import { apiClient } from './api.js';

export async function listUsersApi(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const response = await apiClient.get('/users', { params: cleanParams });
  return response.data.data;
}

export async function getUserApi(id) {
  const response = await apiClient.get(`/users/${id}`);
  return response.data.data.user;
}

export async function createUserApi(payload) {
  const response = await apiClient.post('/users', payload);
  return response.data.data.user;
}

export async function updateUserApi(id, payload) {
  const response = await apiClient.patch(`/users/${id}`, payload);
  return response.data.data.user;
}

export async function updateUserStatusApi(id, isActive) {
  const response = await apiClient.patch(`/users/${id}/status`, { isActive });
  return response.data.data.user;
}

export async function resetUserPasswordApi(id, newPassword) {
  const response = await apiClient.patch(`/users/${id}/reset-password`, { newPassword });
  return response.data;
}

export async function deleteUserApi(id) {
  const response = await apiClient.delete(`/users/${id}`);
  return response.data;
}

export async function listRolesApi() {
  const response = await apiClient.get('/roles');
  return response.data.data.roles;
}

export async function listPermissionsApi() {
  const response = await apiClient.get('/permissions');
  return response.data.data.permissions;
}

export async function updateRolePermissionsApi(roleId, permissionIds) {
  const response = await apiClient.put(`/roles/${roleId}/permissions`, { permissionIds });
  return response.data.data.role;
}
