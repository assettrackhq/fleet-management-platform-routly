import type { SetupServerApi } from 'msw/node';
import { afterAll, afterEach, vi } from 'vitest';

const dom = typeof window !== 'undefined';

// A vmForks context (the DOM project, see vitest.config.ts) gets jsdom's
// globals plus a few of Node's, but not the web streams MSW's interceptors use.
if (typeof WritableStream === 'undefined') {
  const web = await import('node:stream/web');
  Object.assign(globalThis, {
    ReadableStream: globalThis.ReadableStream ?? web.ReadableStream,
    WritableStream: web.WritableStream,
    TransformStream: globalThis.TransformStream ?? web.TransformStream,
    TextEncoderStream: web.TextEncoderStream,
    TextDecoderStream: web.TextDecoderStream,
  });
}

// Logic tests under node render nothing, so they skip the matchers and both
// locales; a file that reads a translation imports `@/i18n` itself.
if (dom) {
  await import('@testing-library/jest-dom/vitest');
  const { default: i18n } = await import('./src/i18n');
  // Components read their words through `t`, so without this every assertion
  // about a label matches the key instead of the text. English, because that is
  // what the existing assertions were written against — the Russian rendering
  // is covered end-to-end instead.
  await i18n.changeLanguage('en');

  // The first fetch in a test file builds the whole demo fleet — seconds of CPU
  // under load — so the default 1000ms for findBy*/waitFor is too short when the
  // suite runs on a busy machine. 4000 stays below vitest's 5000ms test timeout,
  // so a real miss still fails with a readable query error.
  const { configure } = await import('@testing-library/react');
  configure({ asyncUtilTimeout: 4000 });
}

// Reuse the demo mock handlers in tests. Unhandled requests pass through, so
// existing tests that don't touch the network are unaffected.
//
// Importing the handlers builds the whole demo fleet — seconds of CPU per
// file — and most files never fetch, so the server starts on the first fetch.
// A file that does fetch imports `@routly/mocks/node` itself, so that build
// lands in its import rather than inside its first test's timeout.
const realFetch = globalThis.fetch;
let server: Promise<SetupServerApi> | undefined;
const startServer = () => {
  server ??= import('@routly/mocks/node').then(({ server: mocks }) => {
    // MSW wraps whatever `fetch` is current; it must be the real one, or a
    // bypassed request would come back here.
    globalThis.fetch = realFetch;
    mocks.listen({ onUnhandledRequest: 'bypass' });
    return mocks;
  });
  return server;
};
globalThis.fetch = async (input, init) => {
  await startServer();
  return globalThis.fetch(input, init);
};
afterEach(async () => (await server)?.resetHandlers());
afterAll(async () => {
  (await server)?.close();
  globalThis.fetch = realFetch;
});

// The DOM shims below only apply where a test runs under jsdom; logic tests run
// under node, see vitest.config.ts.
if (dom) {
  // Mock ResizeObserver.
  //
  // A real class, not `vi.fn().mockImplementation(...)`: Floating UI — which
  // positions every Radix popover, and so every date picker — calls
  // `new ResizeObserver(...)` and threw "is not a constructor" against the mock.
  class ResizeObserverStub implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  global.ResizeObserver = ResizeObserverStub;

  // jsdom implements neither, and Radix asks for both when a popover opens.
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }

  // Mock matchMedia
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}
