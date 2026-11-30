import { API_BASE_URL, authFetch, sdk } from './transport';

// API health check
export async function checkApiHealth(): Promise<{
  status: 'connected' | 'error';
  latency?: number;
  version?: string;
  error?: string;
}> {
  const startTime = Date.now();

  try {
    const response = await authFetch(`${API_BASE_URL}/health`, {
      signal: AbortSignal.timeout(15000),
    });
    const latency = Date.now() - startTime;
    if (!response.ok) {
      throw sdk.toApiError(await response.json().catch(() => undefined), response);
    }
    const body = (await response.json().catch(() => undefined)) as { version?: string } | undefined;

    return {
      status: 'connected',
      latency,
      version: body?.version,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      status: 'error',
      error: message,
    };
  }
}

/**
 * Get the full URL for a static asset served by the API
 */
export function getApiStaticUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
