import crypto from 'node:crypto';

/**
 * Compute the hex HMAC-SHA256 of a raw request body, keyed by the
 * subscription secret. The result is sent in the `X-Routly-Signature`
 * header (prefixed with `sha256=`) so receivers can verify authenticity.
 *
 * Always signs the EXACT bytes that are sent on the wire — callers must
 * serialize the payload once and reuse the same string for both signing and
 * the request body, otherwise the signature will not validate.
 */
export function signPayload(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

/** Build the full `X-Routly-Signature` header value (`sha256=<hex>`). */
export function buildSignatureHeader(rawBody: string, secret: string): string {
  return `sha256=${signPayload(rawBody, secret)}`;
}

/**
 * Constant-time verification helper (useful for tests and any future inbound
 * verification). Returns false on length mismatch rather than throwing.
 */
export function verifySignature(rawBody: string, secret: string, signatureHeader: string): boolean {
  const expected = buildSignatureHeader(rawBody, secret);
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Generate a random, URL-safe signing secret for a new subscription. */
export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}
