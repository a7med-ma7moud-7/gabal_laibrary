import {
  apiClient,
  clearAccessToken,
  runSingleFlightRefresh,
  setAccessToken,
} from './api.js';

export async function loginRequest({ username, password }) {
  const response = await apiClient.post(
    '/auth/login',
    { username, password },
    { _skipAuthRefresh: true }
  );
  const { user, accessToken } = response.data.data;
  setAccessToken(accessToken);
  return { user, accessToken };
}

export async function refreshSessionRequest() {
  return runSingleFlightRefresh();
}

export async function logoutRequest() {
  try {
    await apiClient.post('/auth/logout', {}, { _skipAuthRefresh: true });
  } catch {
    // Always clear local auth state even if the network/session already expired
  } finally {
    clearAccessToken();
  }
}

export async function getMeRequest() {
  const response = await apiClient.get('/auth/me');
  return response.data.data.user;
}
