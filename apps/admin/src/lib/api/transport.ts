import { createRoutlyClient } from '@routly/sdk';

const API_BASE_URL = import.meta.env.VITE_API_URL?.trim() || '/api';
let getAccessToken: (() => Promise<string>) | null = null;
export function setTokenGetter(getter: () => Promise<string>) {
  getAccessToken = getter;
}

export const sdk = createRoutlyClient({
  baseUrl: API_BASE_URL,
  getToken: () => getAccessToken?.(),
  credentials: 'include',
  shouldAuthenticate: (url) => !url.includes('/health'),
  onTokenError: () => {},
});
export const { authFetch, slowFetch, toApiError } = sdk;
