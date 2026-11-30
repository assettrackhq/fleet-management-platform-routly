import { handlers } from './handlers';

/**
 * The mock network for React Native, started from the mobile app's root layout
 * when `EXPO_PUBLIC_DEMO=true`.
 *
 * MSW's own `setupServer` does not survive this platform. Two things go wrong.
 * Its React Native build installs an XMLHttpRequest interceptor alongside the
 * fetch one, and that interceptor constructs DOM events — React Native 0.86
 * now ships partial versions of those classes with read-only properties, so
 * every request died on "Cannot assign to property 'type' which has only a
 * getter". Dropping to the fetch interceptor alone got responses flowing, but
 * empty: the interceptor rebuilds the resolved response around a stream body,
 * and React Native's `fetch` is `whatwg-fetch`, which has no streams and hands
 * back a response with nothing in it. Status and headers arrived; the fleet did
 * not.
 *
 * So the interception happens here instead, at the only seam this app uses.
 * The handlers are the same ones the web demo and the tests run against — this
 * replaces how they are reached, not what they answer.
 */

type FetchArgs = Parameters<typeof fetch>;

let requestCounter = 0;
let originalFetch: typeof fetch | null = null;

/** Ask each handler in turn, exactly as MSW does, and take the first answer. */
async function resolveFromHandlers(request: Request): Promise<Response | null> {
  for (const handler of handlers) {
    requestCounter += 1;
    const result = await handler.run({
      // Every handler that reads a body consumes it, so each gets its own copy.
      request: request.clone() as Parameters<typeof handler.run>[0]['request'],
      requestId: `demo-${requestCounter}`,
    });
    if (result?.response) return result.response;
  }
  return null;
}

/**
 * Puts `fetch` on the global, whatever state the last writer left it in.
 *
 * React Native installs `fetch` as a lazy accessor and `expo-router/entry`
 * redefines it with `Object.defineProperty(global, 'fetch', { value })` — a
 * descriptor naming only `value`, which inherits `writable` from whatever the
 * conversion from the accessor left behind. Replayed, that conversion leaves it
 * writable and a plain assignment does work; this is not the reason the demo
 * came up empty. It stays because an assignment that loses to a read-only
 * property fails silently in sloppy mode, and the demo would then report itself
 * as running while every request went to a backend that is not there. Defining
 * the property states the attributes instead of inheriting them, and the check
 * below turns a future silent failure into a loud one.
 */
function putFetch(value: typeof fetch): void {
  Object.defineProperty(globalThis, 'fetch', {
    value,
    writable: true,
    configurable: true,
    enumerable: true,
  });
  if (globalThis.fetch !== value) {
    throw new Error('the demo could not take over fetch; it would reach the network instead');
  }
}

type HeadersWithSetCookie = Headers & { getSetCookie?: () => string[] };

/**
 * Gives `Headers` the `getSetCookie` that MSW calls on every response it builds.
 *
 * `HttpResponse.json()` is what every handler in this package returns, and it
 * ends in MSW's `decorateResponse`, which reads `init.headers.getSetCookie()`.
 * React Native's `fetch` is `whatwg-fetch`, whose `Headers` predates that
 * method, so the call was `undefined is not a function` and every handler threw
 * before it could answer. Nothing said "cookies": the exception surfaced as a
 * failed request, which is an empty screen. This is why the demo was empty on
 * the phone while the same handlers served the web demo, where the browser has
 * the method.
 *
 * One element rather than a split on commas. React Native joins repeated
 * headers with ", " and a cookie's own `Expires` date contains a comma, so
 * splitting invents cookies; these handlers set none, and MSW only needs an
 * array back. Installed only when absent, so Node and the browser keep theirs.
 */
function shimHeaders(): void {
  const proto = (globalThis.Headers as unknown as { prototype: HeadersWithSetCookie } | undefined)
    ?.prototype;
  if (!proto || typeof proto.getSetCookie === 'function') return;

  proto.getSetCookie = function getSetCookie(this: Headers): string[] {
    const value = this.get('set-cookie');
    return value ? [value] : [];
  };
}

export const server = {
  listen(): void {
    if (originalFetch) return;
    shimHeaders();
    originalFetch = globalThis.fetch;

    const patched = async (...args: FetchArgs): Promise<Response> => {
      const request = new Request(args[0] as RequestInfo, args[1]);
      const mocked = await resolveFromHandlers(request);

      // Nothing matched: let it go to the network, where it fails like any
      // other request. A gap should be a visible error, not an empty screen.
      if (!mocked) return originalFetch!(...args);

      // Read the body here, while it is still MSW's own response, and hand
      // back a plain one built from the text. This is the step the interceptor
      // gets wrong on React Native.
      const body = await mocked.text();
      // A null-body status refuses any body, even an empty string: `new
      // Response('', { status: 204 })` throws, which turned every DELETE into
      // an error toast after the mock had already deleted.
      const nullBody = mocked.status === 204 || mocked.status === 205 || mocked.status === 304;
      return new Response(nullBody ? null : body, {
        status: mocked.status,
        statusText: mocked.statusText,
        headers: mocked.headers,
      });
    };

    putFetch(patched);
  },

  close(): void {
    if (!originalFetch) return;
    putFetch(originalFetch);
    originalFetch = null;
  },
};
