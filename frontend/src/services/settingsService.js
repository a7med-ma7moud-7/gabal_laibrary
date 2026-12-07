import { apiClient } from './api.js';

export async function getAllSettingsApi() {
  const res = await apiClient.get('/settings');
  return res.data.data;
}

export async function getSettingsByCategoryApi(category) {
  const res = await apiClient.get(`/settings/${category}`);
  return res.data.data;
}

export async function updateSettingsCategoryApi(category, values) {
  const res = await apiClient.put(`/settings/${category}`, values);
  return res.data.data;
}
