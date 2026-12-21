import { cfg } from './storage.js';

const ACCESS_KEY = 'cs_access_token';
const REFRESH_KEY = 'cs_refresh_token';

async function startSession() {
  const baseUrl = cfg().api.replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/api/session`, { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.accessToken || !data.refreshToken) {
    throw new Error(data.error || 'Could not start session');
  }
  localStorage.setItem(ACCESS_KEY, data.accessToken);
  localStorage.setItem(REFRESH_KEY, data.refreshToken);
  return data.accessToken;
}

async function refreshSession() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return startSession();

  const baseUrl = cfg().api.replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/api/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    return startSession();
  }

  const data = await res.json().catch(() => ({}));
  localStorage.setItem(ACCESS_KEY, data.accessToken);
  localStorage.setItem(REFRESH_KEY, data.refreshToken);
  return data.accessToken;
}

export async function ensureAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || startSession();
}

export async function api(path, options = {}) {
  const isAuthRoute = path === '/api/session' || path === '/api/refresh';
  const token = isAuthRoute ? null : await ensureAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(cfg().api.replace(/\/$/, '') + path, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Cannot reach the backend. Is it running at ' + cfg().api + '?');
  }

  if (response.status === 401 && !isAuthRoute && !options._retried) {
    await refreshSession();
    return api(path, { ...options, _retried: true });
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.status === 'error') {
    const fallback =
      response.status === 429
        ? 'Too many requests. Please wait a few minutes and try again.'
        : 'Server error ' + response.status;
    const err = new Error(result.error || result.message || fallback);
    err.status = response.status;
    throw err;
  }
  return result;
}