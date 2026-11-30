import axios, { InternalAxiosRequestConfig } from 'axios';

/**
 * Resolves API Base URL cleanly across Local Development, Docker, Nginx, and Deployed Vercel environments.
 * Prevents Mixed Content and localhost network errors on deployed domains.
 */
export function getApiBaseUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_API_URL?.trim();
  const isBrowser = typeof window !== 'undefined';
  const isLocalHost = isBrowser && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '0.0.0.0'
  );

  if (envUrl) {
    // If running on a deployed public web host (e.g. *.vercel.app) and env is set to localhost,
    // do not attempt mixed-content HTTP calls to localhost!
    if (isBrowser && !isLocalHost && (envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
      return `${window.location.origin}/api`;
    }
    return envUrl;
  }

  // Deployed production environment without env variable -> default to relative /api on current origin
  if (isBrowser && !isLocalHost) {
    return `${window.location.origin}/api`;
  }

  // Local development default
  return 'http://localhost:8000/api';
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 20000 // 20-second timeout to handle cold starts gracefully
});

// Interceptor to dynamically re-evaluate baseURL if needed and inject JWT Bearer Token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    config.baseURL = getApiBaseUrl();
    const token = typeof localStorage !== 'undefined' 
      ? (localStorage.getItem('taskstream_token') || localStorage.getItem('sakthi_seva_auth_token'))
      : null;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
