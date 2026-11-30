import { RoutlyApiError } from './errors.js';

export interface ResponseOptions {
  /** Frontend historically reports only status for non-JSON errors. */
  errorBody?: 'text' | 'status';
  onApiError?: (error: unknown, response: Response) => void;
}

function serverMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const body = data as { detail?: unknown; title?: unknown; error?: unknown; message?: unknown };
  for (const candidate of [body.detail, body.title, body.error, body.message]) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate;
  }
  return null;
}

export function unexpectedEmptyBody(what: string, response: Response): Error {
  const contentType = response.headers.get('content-type') ?? 'none';
  return new Error(
    `Expected a JSON body from ${what} but got status ${response.status} with content-type ${contentType}`
  );
}

export function createResponseHelpers(options: ResponseOptions) {
  function toApiError(error: unknown, response: Response): RoutlyApiError {
    options.onApiError?.(error, response);
    const problem = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>;
    // Not JSON — nginx's own 502 page, or a proxy timeout. openapi-fetch hands
    // the text over as a string, and it still says more than the status does.
    const text =
      options.errorBody !== 'status' && typeof error === 'string' ? error.trim().slice(0, 300) : '';
    const said = serverMessage(problem) ?? (text || null);
    const status = response.status;

    // Scrubbed before constructing: `RoutlyApiError` reads `detail`/`title`
    // verbatim, so a non-string `detail` would surface as "[object Object]" and
    // a blank one as whitespace. Either way the screen shows the fallback.
    const clean: Record<string, unknown> = { ...problem };
    if (said) {
      clean.detail = said;
    } else {
      delete clean.detail;
      if (typeof clean.title !== 'string' || clean.title.trim() === '') delete clean.title;
      clean.detail =
        options.errorBody !== 'status' && response.statusText
          ? `${response.statusText} (status ${status})`
          : `Request failed with status ${status}`;
    }

    return new RoutlyApiError(
      clean,
      problem.status && typeof problem.status === 'number' ? problem.status : status
    );
  }
  async function requestData<T>(
    pending: Promise<{
      data?: T;
      error?: unknown;
      response: Response;
    }>
  ): Promise<T> {
    const { data, error, response } = await pending;
    if (error !== undefined) {
      throw toApiError(error, response);
    }
    if (data === undefined) {
      // A 204 is a delete's answer and belongs to `requestEmpty`, not here.
      // Anything else resolving without data is a 2xx with an empty or
      // non-JSON body — in the demo that is the SPA shell (index.html, 200)
      // served for a request that walked past the mocks — and resolving
      // `undefined` turns it into a cryptic "[queryKey] data is undefined"
      // two layers up in React Query. Name the route instead.
      throw unexpectedEmptyBody(pathOf(response), response);
    }
    return data;
  }

  /**
   * The request for an error message: the path when the response carries its
   * URL, `the response` in test runtimes where it does not.
   */
  function pathOf(response: Response): string {
    try {
      const url = new URL(response.url);
      if (url.pathname) return url.pathname;
    } catch {
      // Relative or empty URL — fall through to the label below.
    }
    return 'the response';
  }

  /**
   * Unwrap a file download (`parseAs: 'blob'` at the call site), or throw.
   */
  async function downloadBlob(
    pending: Promise<{
      data?: unknown;
      error?: unknown;
      response: Response;
    }>
  ): Promise<Blob> {
    const { data, error, response } = await pending;
    if (error !== undefined || !(data instanceof Blob)) {
      throw toApiError(error, response);
    }
    return data;
  }

  /**
   * Await a 204/empty response, or throw. `request()` treats missing data as
   * failure, which is wrong for deletes — they answer nothing on success.
   */
  async function requestEmpty(
    pending: Promise<{
      error?: unknown;
      response: Response;
    }>
  ): Promise<void> {
    const { error, response } = await pending;
    // A proxy that answers 401 or 502 with an empty body leaves `error` unset.
    if (error !== undefined || !response.ok) {
      throw toApiError(error, response);
    }
  }

  return { toApiError, requestData, requestEmpty, downloadBlob };
}
