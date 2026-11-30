export interface AuthFetchInit extends RequestInit {
  timeoutMs?: number | false;
}

export interface TransportOptions {
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  fetch?: (input: Request, init?: RequestInit) => Promise<Response>;
  credentials?: RequestCredentials;
  /** Default 30 seconds; false disables the deadline. slowFetch defaults to five minutes. */
  timeoutMs?: number | false;
  slowRequestTimeoutMs?: number;
  shouldAuthenticate?: (url: string) => boolean;
  /** Await mock setup or supply app-specific headers before authentication. */
  beforeRequest?: (url: string, headers: Headers) => void | Promise<void>;
  /** Token failures propagate unless this callback handles them. */
  onTokenError?: (error: unknown) => void;
  /** May refresh a session or redirect; no automatic retry of writes. */
  onUnauthorized?: (response: Response) => void | Promise<void>;
  onResponse?: (response: Response) => void | Promise<void>;
  onSlowRequest?: (url: string) => void;
  slowRequestThresholdMs?: number;
}

function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function')
    return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => {
    const reason = new Error('The operation was aborted due to timeout');
    reason.name = 'TimeoutError';
    controller.abort(reason);
  }, ms);
  return controller.signal;
}

function composeSignals(signals: AbortSignal[]): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function')
    return AbortSignal.any(signals);
  const controller = new AbortController();
  const listeners = new Map<AbortSignal, () => void>();
  const abort = (signal: AbortSignal) => {
    controller.abort(signal.reason);
    for (const [source, listener] of listeners) source.removeEventListener('abort', listener);
    listeners.clear();
  };
  for (const signal of signals) {
    if (signal.aborted) {
      abort(signal);
      break;
    }
    const listener = () => abort(signal);
    listeners.set(signal, listener);
    signal.addEventListener('abort', listener, { once: true });
  }
  return controller.signal;
}

export function createTransport(options: TransportOptions) {
  async function authFetch(
    input: RequestInfo | URL,
    { timeoutMs = options.timeoutMs ?? 30_000, ...init }: AuthFetchInit = {},
    timeoutOverride?: number
  ): Promise<Response> {
    const request = typeof Request !== 'undefined' && input instanceof Request ? input : null;
    const url = request?.url ?? String(input);
    const headers = new Headers(request?.headers);
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    await options.beforeRequest?.(url, headers);
    if (options.shouldAuthenticate?.(url) !== false && options.getToken) {
      try {
        const token = await options.getToken();
        if (token && !headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
      } catch (error) {
        if (!options.onTokenError) throw error;
        options.onTokenError(error);
      }
    }
    if (!headers.has('content-type') && typeof init.body === 'string') {
      headers.set('content-type', 'application/json');
    }
    const callerSignal = init.signal ?? request?.signal;
    const deadline = timeoutOverride ?? timeoutMs;
    const timeout = deadline === false ? undefined : timeoutSignal(deadline);
    const signal = timeout
      ? callerSignal
        ? composeSignals([callerSignal, timeout])
        : timeout
      : callerSignal;
    const slowTimer = options.onSlowRequest
      ? setTimeout(() => options.onSlowRequest?.(url), options.slowRequestThresholdMs ?? 5_000)
      : undefined;
    try {
      const fetchInit: RequestInit = {
        ...init,
        ...(options.credentials ? { credentials: options.credentials } : {}),
        headers,
        signal,
      };
      const response = options.fetch
        ? await options.fetch(new Request(input, fetchInit), fetchInit)
        : await globalThis.fetch(input, fetchInit);
      if (response.status === 401) await options.onUnauthorized?.(response);
      await options.onResponse?.(response);
      return response;
    } finally {
      if (slowTimer !== undefined) clearTimeout(slowTimer);
    }
  }
  const slowFetch = (input: Request) =>
    authFetch(input, {
      timeoutMs: options.slowRequestTimeoutMs ?? 300_000,
    });
  return { authFetch, slowFetch };
}
