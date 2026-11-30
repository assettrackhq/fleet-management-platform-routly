import createClient, { type Client } from 'openapi-fetch';
import { createResponseHelpers, type ResponseOptions } from './responses.js';
import type { paths } from './schema.js';
import { createTransport, type TransportOptions } from './transport.js';

export type Credential = string | (() => string | Promise<string>);
export interface RoutlyClientOptions extends TransportOptions, ResponseOptions {
  baseUrl: string;
  /** API key compatibility alias; getToken takes precedence. */
  apiKey?: Credential;
  headers?: Record<string, string>;
}
export type RoutlyClient = Client<paths> &
  ReturnType<typeof createTransport> &
  ReturnType<typeof createResponseHelpers>;

/** Typed calls return error values; requestData/requestEmpty throw readable Errors. */
export function createRoutlyClient(options: RoutlyClientOptions): RoutlyClient {
  const credential = options.apiKey;
  const transport = createTransport({
    ...options,
    getToken:
      options.getToken ??
      (credential
        ? () => (typeof credential === 'function' ? credential() : credential)
        : undefined),
  });
  return Object.assign(
    createClient<paths>({
      baseUrl: options.baseUrl,
      fetch: transport.authFetch,
      headers: options.headers,
    }),
    transport,
    createResponseHelpers(options)
  );
}
