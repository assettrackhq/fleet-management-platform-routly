import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';

/**
 * Minting, recognising and comparing a machine credential.
 *
 * Separate from the service that reads the database so the pure parts can be
 * tested without one, and so nothing that only needs to recognise a token has
 * to import Prisma to do it.
 */

/**
 * Every key starts with this.
 *
 * A recognisable prefix is what lets a secret scanner — GitHub's, gitleaks in
 * this repository's own Security workflow — find one that has been pasted into
 * a commit. An opaque random string is indistinguishable from a hash and gets
 * found by nobody.
 */
export const API_KEY_PREFIX = 'rk_';

/** 32 bytes of CSPRNG, base64url. Nothing here is derived from anything. */
const SECRET_BYTES = 32;

/**
 * How much of the token a list may show: the prefix plus eight characters.
 *
 * Enough for somebody to tell two keys apart in a table without the stored
 * fragment being worth stealing — 2^48 of the secret is gone, 2^208 remains.
 */
const DISPLAY_CHARS = API_KEY_PREFIX.length + 8;

export interface MintedKey {
  /** Shown once, at creation. Nothing stores this. */
  token: string;
  /** What the row holds instead. */
  hash: string;
  /** What the row shows. */
  prefix: string;
}

export function mintApiKey(): MintedKey {
  const token = `${API_KEY_PREFIX}${randomBytes(SECRET_BYTES).toString('base64url')}`;
  return { token, hash: hashApiKey(token), prefix: token.slice(0, DISPLAY_CHARS) };
}

/**
 * SHA-256, not bcrypt or argon2.
 *
 * A password is short, human-chosen and worth grinding; this is 256 bits of
 * CSPRNG output, where a brute force has nothing to exploit and the work factor
 * buys nothing. What it would cost is real: a KDF on every request turns a
 * per-request lookup into tens of milliseconds of CPU, and this runs on the hot
 * path of every API call an integration makes.
 */
export function hashApiKey(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Compares two hex digests without letting the clock say where they differ. */
export function hashesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}

/**
 * The token on a request, from either header the ecosystem uses.
 *
 * `Authorization: Bearer` is what an OpenAPI client generates and what the SDK
 * sends; `X-API-Key` is what a webhook console or a cURL example usually offers.
 * Accepting both costs one line and saves an integration a support question.
 *
 * A bearer value that is not one of ours is left alone, because that is a
 * Better Auth session token and the caller after this one wants it.
 */
export function readApiKeyHeader(request: Pick<FastifyRequest, 'headers'>): string | null {
  const direct = request.headers['x-api-key'];
  if (typeof direct === 'string' && direct.startsWith(API_KEY_PREFIX)) return direct.trim();

  const authorization = request.headers.authorization;
  if (typeof authorization !== 'string') return null;
  const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : null;
  return bearer?.startsWith(API_KEY_PREFIX) ? bearer : null;
}
