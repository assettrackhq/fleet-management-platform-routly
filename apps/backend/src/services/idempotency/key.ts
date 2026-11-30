import { createHash } from 'node:crypto';
import { pipeline, type Readable, Transform } from 'node:stream';
import type { FastifyRequest } from 'fastify';

/**
 * The `Idempotency-Key` request header, as draft-ietf-httpapi-idempotency-key
 * describes it: a client-chosen string that makes a retried POST or PATCH safe,
 * because the server answers the retry with the first attempt's response.
 */

export const IDEMPOTENCY_HEADER = 'idempotency-key';

/** Methods a key applies to. GET, PUT and DELETE are idempotent already. */
export function appliesTo(method: string): boolean {
  return method === 'POST' || method === 'PATCH';
}

/** 1–255 printable ASCII characters; anything else is refused with a 400. */
const VALID_KEY = /^[\x20-\x7e]{1,255}$/;

export type KeyReading = { kind: 'absent' } | { kind: 'invalid' } | { kind: 'key'; value: string };

/**
 * `sent` is how many times the header arrived (`headerCount`). A repeated
 * header is ambiguous — which attempt did the client mean? — and refused.
 */
export function readIdempotencyKey(
  value: string | string[] | undefined,
  sent = value === undefined ? 0 : 1
): KeyReading {
  if (value === undefined) return { kind: 'absent' };
  if (sent > 1 || Array.isArray(value) || !VALID_KEY.test(value)) return { kind: 'invalid' };
  return { kind: 'key', value };
}

/**
 * How many times a header was sent, from Node's raw `[name, value, …]` list.
 *
 * Node folds a repeated header it does not know into one comma-joined string,
 * so `Idempotency-Key: a` twice reaches `request.headers` as `a, a` — itself a
 * valid key. Only the raw list still shows there were two.
 */
export function headerCount(rawHeaders: readonly string[], name: string): number {
  let count = 0;
  for (let index = 0; index < rawHeaders.length; index += 2) {
    if (rawHeaders[index].toLowerCase() === name) count += 1;
  }
  return count;
}

/**
 * Where a key's record lives.
 *
 * Scoped by organisation and credential, so two callers who happen to pick the
 * same key never see each other's answers, and by method and URL, so one key
 * reused on another endpoint — or the same endpoint for another vehicle — is a
 * new request rather than a replay of the wrong one. The parts the client
 * chose are hashed to keep the Redis key short and free of their characters.
 */
export function storageKey(parts: {
  organizationId: string;
  credential: string;
  method: string;
  url: string;
  key: string;
}): string {
  const scoped = createHash('sha256')
    .update(`${parts.method}\n${parts.url}\n${parts.key}`)
    .digest('base64url');
  return `idempotency:${parts.organizationId}:${parts.credential}:${scoped}`;
}

/** Who a key belongs to: the API key if there is one, else the person. */
export function credentialOf(request: Pick<FastifyRequest, 'apiKeyId' | 'userId'>): string | null {
  if (request.apiKeyId) return `key:${request.apiKeyId}`;
  if (request.userId) return `user:${request.userId}`;
  return null;
}

export const EMPTY_BODY_FINGERPRINT = createHash('sha256').digest('hex');

/**
 * Hash the raw body on its way to the parser.
 *
 * The draft compares the bytes the client sent, not what the parser made of
 * them, and Fastify keeps no copy of those bytes. Teeing the stream costs one
 * hash update per chunk and no buffering. `digest()` is defined once the body
 * has been read through, which the JSON parser has done by `preHandler`.
 */
export function fingerprintStream(payload: Readable): {
  stream: Readable;
  digest: () => string | undefined;
} {
  const hash = createHash('sha256');
  let digest: string | undefined;
  const tee = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      hash.update(chunk);
      callback(null, chunk);
    },
    flush(callback) {
      digest = hash.digest('hex');
      callback();
    },
  });
  // `pipeline` forwards an aborted upload to the parser as an error.
  pipeline(payload, tee, () => {});
  return { stream: tee, digest: () => digest };
}
