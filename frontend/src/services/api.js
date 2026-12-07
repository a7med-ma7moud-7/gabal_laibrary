import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

// In-memory access token storage (never persisted to localStorage/sessionStorage)
let inMemoryAccessToken = null;
let unauthorizedHandler = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function clearAccessToken() {
  inMemoryAccessToken = null;
}

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

export async function runSingleFlightRefresh() {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post('/auth/refresh', {}, { _skipAuthRefresh: true })
      .then((res) => {
        const nextToken = res.data?.data?.accessToken || null;
        setAccessToken(nextToken);
        return res.data?.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const isAuthEndpoint =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/logout');

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest._skipAuthRefresh &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;

      try {
        const refreshed = await runSingleFlightRefresh();
        if (refreshed?.accessToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        clearAccessToken();
        unauthorizedHandler?.();
      }
    }

    return Promise.reject(error);
  }
);

export async function fetchHealthStatus() {
  const response = await apiClient.get('/health', {
    _skipAuthRefresh: true,
    validateStatus: (status) => status === 200 || status === 503,
  });

  return {
    statusCode: response.status,
    payload: response.data,
  };
}
