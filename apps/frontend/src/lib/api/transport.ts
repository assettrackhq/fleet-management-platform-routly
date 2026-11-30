import { createRoutlyClient } from '@routly/sdk';
import { isMockAuth, MOCK_AUTH_USER } from '@/lib/authMode';

export const API_BASE_URL = import.meta.env.VITE_API_URL?.trim() || '/api';
export const SLOW_REQUEST_TIMEOUT_MS = 5 * 60_000;
export const logApi = {
  warn: (...args: unknown[]) => {
    if (import.meta.env.DEV) console.warn(...args);
  },
  error: (...args: unknown[]) => {
    if (import.meta.env.DEV) console.error(...args);
  },
};
let getAccessToken: (() => Promise<string>) | null = null;
export function setTokenGetter(getter: () => Promise<string>) {
  getAccessToken = getter;
}
/**
 * What to do when the API answers 401. The session lives in the auth provider,
 * which this module cannot import, so the provider registers itself here the
 * same way it hands over the token getter.
 */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export const sdk = createRoutlyClient({
  baseUrl: API_BASE_URL,
  getToken: () => (isMockAuth ? undefined : getAccessToken?.()),
  shouldAuthenticate: (url) => !url.includes('/health'),
  beforeRequest: async (url, headers) => {
    if (isMockAuth && !url.includes('/health')) {
      headers.set('x-test-org-id', MOCK_AUTH_USER.organizationId);
      headers.set('x-test-user-id', MOCK_AUTH_USER.id);
      headers.set('x-test-role', MOCK_AUTH_USER.role);
    }
  },
  onTokenError: (error) => logApi.warn('Failed to get access token:', error),
  errorBody: 'status',
  onApiError: (error, response) => {
    switch (response.status) {
      case 401:
        logApi.error('Unauthorized - token may be expired');
        onUnauthorized?.();
        break;
      case 403:
        logApi.error('Forbidden - insufficient permissions');
        break;
      case 404:
        logApi.warn('Resource not found');
        break;
      case 500:
        logApi.error('Server error:', error && typeof error === 'object' ? error : {});
        break;
    }
  },
});
export const { authFetch } = sdk;
