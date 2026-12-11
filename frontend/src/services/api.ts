import axios from 'axios';

export const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('eduattend_access_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

// Response interceptor to handle Refresh Token Rotation safely
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const requestUrl = String(originalRequest.url || '');
    const isAuthRoute =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/mfa/verify-login');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;
      const storedRefreshToken = localStorage.getItem('eduattend_refresh_token');
      if (!storedRefreshToken) {
        localStorage.removeItem('eduattend_access_token');
        return Promise.reject(error);
      }

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post('/api/v1/auth/refresh', { refreshToken: storedRefreshToken })
            .then((res) => {
              if (res.data?.success && res.data?.data?.accessToken) {
                localStorage.setItem('eduattend_access_token', res.data.data.accessToken);
                if (res.data.data.refreshToken) {
                  localStorage.setItem('eduattend_refresh_token', res.data.data.refreshToken);
                }
                return res.data.data.accessToken as string;
              }
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        if (newAccessToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        }
      } catch {
        // Refresh failed or token reused; clear local credentials
      }

      localStorage.removeItem('eduattend_access_token');
      localStorage.removeItem('eduattend_refresh_token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
