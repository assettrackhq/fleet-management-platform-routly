import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { config } from '../../config/env.js';
import { isBlockedAddress } from './ipRanges.js';

/**
 * SSRF protection for outbound customer webhooks.
 *
 * A webhook URL is fully customer-controlled (any MANAGER can create one), so
 * without protection a subscription could point at a private/loopback/
 * link-local/cloud-metadata address and — because we store and surface the
 * response body via GET /v1/admin/webhooks/:id/deliveries — turn the dispatcher
 * into a blind/partial SSRF proxy inside the perimeter (e.g. the EC2/GCP
 * metadata endpoint at 169.254.169.254, a local Redis/ClickHouse, etc.).
 *
 * Defense is twofold:
 *   1. CREATE/UPDATE time — assertPublicWebhookUrl() rejects a URL whose host
 *      resolves to any blocked address (fail closed with a clear 400).
 *   2. DELIVERY time — re-resolve + re-assert immediately before the request to
 *      catch DNS rebinding (a host that resolved public at create time but now
 *      resolves to a private IP). A residual TOCTOU window remains between this
 *      check and the socket connect (Node's global fetch / undici does not let
 *      us cheaply pin the connect-time IP without bundling a standalone undici
 *      Agent dependency); the window is documented and the create-time +
 *      delivery-time checks plus the short per-request timeout keep it small.
 *
 * Self-host operators who knowingly target internal endpoints can opt out with
 * WEBHOOK_ALLOW_PRIVATE_TARGETS=true (default false — fail closed).
 */

/** Env escape hatch for self-host operators targeting internal endpoints. */
function isPrivateTargetsAllowed(): boolean {
  return config.WEBHOOK_ALLOW_PRIVATE_TARGETS;
}

/** Thrown when a webhook URL is rejected by the SSRF guard. */
export class BlockedWebhookUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockedWebhookUrlError';
  }
}

function parseWebhookUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new BlockedWebhookUrlError('Webhook URL is not a valid URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BlockedWebhookUrlError('Webhook URL must use http or https');
  }
  if (parsed.username || parsed.password) {
    throw new BlockedWebhookUrlError('Webhook URL must not contain credentials');
  }
  if (!parsed.hostname) {
    throw new BlockedWebhookUrlError('Webhook URL must have a host');
  }
  return parsed;
}

/**
 * Validate a webhook target URL and assert it does NOT resolve to a private,
 * loopback, link-local, or otherwise blocked address. Throws
 * BlockedWebhookUrlError with a clear message when the target is unsafe.
 *
 * Resolves the hostname via dns.lookup({ all: true }) and rejects if ANY
 * resolved address is blocked. When the host is itself an IP literal, the
 * range check is applied directly (no DNS).
 *
 * No-op (allows everything that parses as http/https) when
 * WEBHOOK_ALLOW_PRIVATE_TARGETS=true.
 */
export async function assertPublicWebhookUrl(
  url: string,
  lookupImpl: typeof lookup = lookup
): Promise<void> {
  const parsed = parseWebhookUrl(url);

  if (isPrivateTargetsAllowed()) return;

  const host = parsed.hostname.replace(/^\[|\]$/g, ''); // strip IPv6 brackets

  // Direct IP literal — no DNS needed.
  if (isIP(host) !== 0) {
    if (isBlockedAddress(host)) {
      throw new BlockedWebhookUrlError(
        `Webhook URL resolves to a blocked (private/loopback/link-local) address: ${host}`
      );
    }
    return;
  }

  let results: Array<{ address: string }>;
  try {
    results = await lookupImpl(host, { all: true });
  } catch {
    throw new BlockedWebhookUrlError(`Webhook URL host could not be resolved: ${host}`);
  }

  if (results.length === 0) {
    throw new BlockedWebhookUrlError(`Webhook URL host did not resolve to any address: ${host}`);
  }

  for (const { address } of results) {
    if (isBlockedAddress(address)) {
      throw new BlockedWebhookUrlError(
        `Webhook URL host ${host} resolves to a blocked (private/loopback/link-local) address: ${address}`
      );
    }
  }
}
