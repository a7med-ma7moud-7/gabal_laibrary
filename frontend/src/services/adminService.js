import { apiClient } from './api.js';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

export async function listAuditLogsApi(params = {}) {
  const res = await apiClient.get('/audit-logs', { params: cleanParams(params) });
  return res.data.data;
}

export async function getAuditLogByIdApi(id) {
  const res = await apiClient.get(`/audit-logs/${id}`);
  return res.data.data.log;
}

export async function exportAuditLogsCsvApi(params = {}) {
  const res = await apiClient.get('/audit-logs/export', {
    params: cleanParams(params),
    responseType: 'blob',
  });
  return res.data;
}

export async function getUserActivityOverviewApi() {
  const res = await apiClient.get('/admin/user-activity/overview');
  return res.data.data;
}

export async function getRecentUserActivityApi(limit = 20) {
  const res = await apiClient.get('/admin/user-activity/recent', { params: { limit } });
  return res.data.data;
}

export async function getUserActivityByUserIdApi(userId, limit = 50) {
  const res = await apiClient.get(`/admin/user-activity/${userId}`, { params: { limit } });
  return res.data.data;
}
