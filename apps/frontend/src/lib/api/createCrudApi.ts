import { toApiError, unexpectedEmptyBody } from './client';
import { apiUrl, authFetch } from './transport';

/**
 * Options for {@link createCrudApi}.
 *
 * A resource usually exposes all five CRUD methods against a single `basePath`
 * (e.g. `/v1/drivers`). Some resources read from a public path but mutate via an
 * admin path; for those, pass `itemBasePath`/`writeBasePath` overrides so the
 * generated methods reproduce the exact endpoints the hand-written code used.
 */
export interface CrudApiOptions {
  /** Base path used for the collection list endpoint and (by default) all others. */
  basePath: string;
  /**
   * Base path used for single-item endpoints (`get`/`update`/`remove`).
   * Defaults to {@link basePath}.
   */
  itemBasePath?: string;
  /**
   * Base path used for the `create` (POST collection) endpoint.
   * Defaults to {@link basePath}.
   */
  writeBasePath?: string;
}

/**
 * Generic CRUD client factory.
 *
 * Returns `{ list, get, create, update, remove }` that wrap the shared
 * `authFetch` transport
 * with the exact envelope-unwrapping (`response.data`), query-param handling and
 * return shapes used by the hand-written per-resource clients.
 *
 * @typeParam ListResponse - shape returned by the list endpoint (e.g. `PaginatedResponse<T>`)
 * @typeParam DetailResponse - shape returned by the single-item GET endpoint
 * @typeParam CreateInput - body accepted by the create endpoint
 * @typeParam UpdateInput - body accepted by the update endpoint
 * @typeParam CreateResponse - shape returned by create (defaults to DetailResponse)
 * @typeParam UpdateResponse - shape returned by update (defaults to CreateResponse)
 */
/**
 * Generic CRUD client factory.
 *
 * Returns `{ list, get, create, update, remove }` with the exact
 * envelope-unwrapping, query-param handling and return shapes the callers
 * expect: flat values are stringified, `null`/`undefined`
 * are dropped, arrays go comma-joined (the wire format the server parses).
 */
export function createCrudApi<
  ListResponse,
  DetailResponse,
  CreateInput,
  UpdateInput,
  ListParams = Record<string, unknown>,
  CreateResponse = DetailResponse,
  UpdateResponse = CreateResponse,
>(options: CrudApiOptions) {
  const { basePath } = options;
  const itemBasePath = options.itemBasePath ?? basePath;
  const writeBasePath = options.writeBasePath ?? basePath;

  function toQuery(params: ListParams): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries((params ?? {}) as Record<string, unknown>)) {
      if (value === undefined || value === null) continue;
      search.append(key, Array.isArray(value) ? value.map(String).join(',') : String(value));
    }
    const query = search.toString();
    return query ? `?${query}` : '';
  }

  async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    if (init?.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    // `/v1/...` is the API's path, not the page's: without the base it went to
    // the SPA, which answered index.html with a 200.
    const method = init?.method ?? 'GET';
    const response = await authFetch(apiUrl(path), { ...init, headers });
    const data = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw toApiError(data, response);
    }
    if (data === undefined) {
      // A 204 answers nothing on purpose (deletes). Anything else resolving
      // without a body is the SPA shell served for a request that missed both
      // the backend and the mocks — and resolving `undefined` turns it into a
      // cryptic "[queryKey] data is undefined" two layers up in React Query.
      if (response.status === 204 || response.status === 205) return undefined as T;
      throw unexpectedEmptyBody(`${method} ${path}`, response);
    }
    return data as T;
  }

  async function list(params: ListParams = {} as ListParams): Promise<ListResponse> {
    return requestJson<ListResponse>(`${basePath}${toQuery(params)}`);
  }

  async function get(id: string): Promise<DetailResponse> {
    return requestJson<DetailResponse>(`${itemBasePath}/${id}`);
  }

  async function create(data: CreateInput): Promise<CreateResponse> {
    return requestJson<CreateResponse>(writeBasePath, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async function update(id: string, data: UpdateInput): Promise<UpdateResponse> {
    return requestJson<UpdateResponse>(`${itemBasePath}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async function remove(id: string): Promise<void> {
    await requestJson<unknown>(`${itemBasePath}/${id}`, { method: 'DELETE' });
  }

  return { list, get, create, update, remove };
}
