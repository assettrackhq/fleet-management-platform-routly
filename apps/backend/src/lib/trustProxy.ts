import { config } from '../config/env.js';

// ABOUTME: Which peers may be believed when they claim a client's address in X-Forwarded-For.
// ABOUTME: `trustProxy: true` believed anybody, and the rate limiter keys on the result.

/**
 * `X-Forwarded-For` is written by the client and appended to by each proxy.
 *
 * The app ran `trustProxy: true`, which tells Fastify every address in that
 * header is a proxy it trusts — so `request.ip` became the *leftmost* value,
 * the one the caller wrote. The rate limiter falls back to `request.ip` for
 * anything without a session, which is every webhook and every sign-in attempt:
 * a different forged header per request put each one in its own bucket and the
 * limiter counted to one for ever. It reported itself working while bounding
 * nothing. The same value gates the Flespi IP allow-list.
 *
 * This is Fastify issue #5865, and the condition it names is ours exactly: an
 * nginx that appends the real peer with `$proxy_add_x_forwarded_for`.
 *
 * The default trusts the header only when the machine we are actually talking
 * to is loopback, link-local or private — true for nginx on the same host and
 * for nginx in the compose network, false for anyone arriving off the internet.
 * proxy-addr then walks the chain right to left and discards those hops, so the
 * address it returns is the one nginx observed rather than the one the caller
 * typed.
 */
const PRIVATE_PEERS = 'loopback, linklocal, uniquelocal';

export type TrustProxySetting = boolean | string;

/** A bare integer: a hop count, which Fastify 5.12 voids into trusting nobody. */
const HOP_COUNT = /^\d+$/;

/**
 * Read `TRUST_PROXY`. Accepts:
 *
 * - unset — trust private peers only (the default above)
 * - `false` / `0` — trust nothing; `request.ip` is always the socket address
 * - `true` — trust every hop. Only correct when nothing but a proxy you control
 *   can open a connection to this process
 * - anything else — a comma-separated list of addresses, CIDRs or the
 *   `loopback` / `linklocal` / `uniquelocal` presets
 *
 * A bare integer is not accepted. Fastify 5.12 dropped it from the type and
 * made it fail closed at runtime — a numeric setting trusts nobody, because a hop count cannot say anything about the
 * peer actually connecting, so a direct client could spoof `X-Forwarded-For`
 * by supplying enough hops. Rather than pass a value Fastify silently voids,
 * fall back to the private-peer default and say so.
 */
export function resolveTrustProxy(raw: string | undefined = config.TRUST_PROXY): TrustProxySetting {
  const value = raw?.trim();
  if (!value) return PRIVATE_PEERS;

  const lowered = value.toLowerCase();
  if (lowered === 'false' || lowered === '0') return false;
  if (lowered === 'true') return true;

  // Still matched explicitly so the operator gets told, rather than having the
  // string "2" fall through and be compiled as an address list. The telling
  // itself happens in `buildApp` via `fastify.log`: this stays side-effect
  // free so tests and scripts can resolve the setting without a logger.
  if (HOP_COUNT.test(value)) {
    return PRIVATE_PEERS;
  }

  return value;
}

/**
 * The operator-facing warning for a hop-count `TRUST_PROXY`.
 *
 * Resolution stays silent (see above); `buildApp` emits whatever this returns
 * through `fastify.log.warn` right after the instance exists. Null when there
 * is nothing to say.
 */
export function trustProxyNotice(raw: string | undefined = config.TRUST_PROXY): string | null {
  const value = raw?.trim();
  if (!value || !HOP_COUNT.test(value)) return null;
  return (
    `TRUST_PROXY=${value} is a hop count, which Fastify no longer honours: it would ` +
    `trust no proxy at all. Falling back to "${PRIVATE_PEERS}". ` +
    `Name the proxies instead, as addresses or CIDRs.`
  );
}
