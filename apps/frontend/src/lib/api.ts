import { getAccessToken, getStoredUser } from './supabase';

export function getOrCreateDeviceId(): string {
  try {
    let deviceId = localStorage.getItem('cf_device_id');
    if (!deviceId) {
      deviceId = `dev-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      localStorage.setItem('cf_device_id', deviceId);
    }
    return deviceId;
  } catch {
    return 'dev-browser';
  }
}

/**
 * Centralized API fetch helper.
 * Uses relative /api/* paths (proxied by Vite / same-origin in prod) and injects
 * Authorization Bearer token + device headers automatically.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getAccessToken();
  const user = getStoredUser();
  const headers = new Headers(init.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('x-device-id')) {
    headers.set('x-device-id', getOrCreateDeviceId());
  }
  if (user?.email && !headers.has('x-user-email')) {
    headers.set('x-user-email', user.email);
  }
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(path.startsWith('/') ? path : `/${path}`, {
    ...init,
    headers,
  });
}
