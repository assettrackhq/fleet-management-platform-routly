import crypto from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { config } from '../../../config/env.js';
import { timingSafeEqualUtf8 } from '../../../utils/timingSafe.js';
import { allowUnauthenticatedIngest } from '../ingestAuth.js';
import type { WebhookAuthResult } from '../types.js';
import { type Cidr, isIpAllowed, parseCidrList } from './ipAllowlist.js';

/**
 * Flespi webhook authentication.
 *
 * Three mechanisms, checked in this order:
 *   1. IP allow-list  — opt-in, OFF by default (ALLOW_FLESPI_IP_BYPASS).
 *   2. HMAC-SHA256    — `x-flespi-signature` over the RAW body (preferred).
 *   3. Shared secret  — `x-webhook-secret` compared in constant time.
 *
 * Fails closed: a request that matches none of the above is rejected with 401.
 */

const SIGNATURE_HEADER = 'x-flespi-signature';
const SECRET_HEADER = 'x-webhook-secret';

function reject(code: number, error: string): WebhookAuthResult {
  return { code, body: { success: false, error } };
}

/**
 * Verify a hex HMAC-SHA256 signature over the raw body.
 * Rejects non-hex input up front — `Buffer.from(x, 'hex')` silently truncates
 * at the first invalid character, which would otherwise compare a short buffer.
 */
export function verifyHmacSignature(payload: string, signature: string, secret: string): boolean {
  if (!/^[0-9a-f]+$/i.test(signature) || signature.length % 2 !== 0) return false;

  const expected = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest();
  const provided = Buffer.from(signature, 'hex');
  if (provided.length !== expected.length) return false;

  return crypto.timingSafeEqual(provided, expected);
}

let cachedRaw: string | undefined;
let cachedCidrs: Cidr[] = [];

/**
 * Resolve (and memoize) the trusted CIDR list from env. Recomputed whenever the
 * env value changes so tests can flip it without a module reset.
 */
function trustedCidrs(): Cidr[] {
  const raw = config.FLESPI_TRUSTED_IPS;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedCidrs = parseCidrList(raw).cidrs;
  }
  return cachedCidrs;
}

/**
 * Verify a Flespi webhook request.
 * Returns null when authenticated, or an error result to short-circuit with.
 *
 * SECURITY: the IP bypass trusts `request.ip`, which Fastify derives from
 * X-Forwarded-For because the app runs with `trustProxy: true`. That header is
 * client-supplied, so the bypass is only safe when a proxy you control
 * terminates every inbound request and overwrites it. It is therefore off
 * unless ALLOW_FLESPI_IP_BYPASS=true is set deliberately. Prefer the HMAC path.
 */
export function verifyFlespiAuth(
  request: FastifyRequest,
  secret?: string
): WebhookAuthResult | null {
  // Dev-only kill switch; hard-ignored in production.
  if (allowUnauthenticatedIngest()) return null;

  if (config.ALLOW_FLESPI_IP_BYPASS && isIpAllowed(request.ip, trustedCidrs())) {
    return null;
  }

  const webhookSecret = secret ?? config.FLESPI_WEBHOOK_SECRET;
  if (!webhookSecret) {
    // No secret configured: refuse everywhere rather than only in production —
    // an unauthenticated ingestion endpoint writes straight to the telemetry
    // pipeline, and a dev default that silently accepts anything is exactly the
    // sort of thing that reaches staging. Use ALLOW_UNAUTHENTICATED_INGEST to opt out.
    return reject(500, 'Webhook secret not configured');
  }

  const signature = request.headers[SIGNATURE_HEADER];
  if (typeof signature === 'string') {
    const { rawBody } = request as FastifyRequest & { rawBody?: string };
    if (typeof rawBody !== 'string') {
      return reject(500, 'Internal error: raw body unavailable');
    }
    return verifyHmacSignature(rawBody, signature, webhookSecret)
      ? null
      : reject(401, 'Invalid signature');
  }

  const secretHeader = request.headers[SECRET_HEADER];
  if (typeof secretHeader === 'string') {
    return timingSafeEqualUtf8(secretHeader, webhookSecret) ? null : reject(401, 'Invalid secret');
  }

  return reject(401, 'Missing authentication header');
}
