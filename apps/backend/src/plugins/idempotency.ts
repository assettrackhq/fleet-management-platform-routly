import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { keepable, keptHeaders } from '../services/idempotency/answer.js';
import {
  appliesTo,
  credentialOf,
  EMPTY_BODY_FINGERPRINT,
  fingerprintStream,
  headerCount,
  IDEMPOTENCY_HEADER,
  readIdempotencyKey,
  storageKey,
} from '../services/idempotency/key.js';
import {
  createRedisIdempotencyStore,
  type DoneRecord,
  type IdempotencyStore,
} from '../services/idempotency/store.js';
import { AppError } from './errorHandler.js';
import {
  DONE_TTL_SECONDS,
  type Hold,
  type IdempotencyPluginOptions,
  PENDING_TTL_SECONDS,
  TRANSIENT_STATUSES,
} from './idempotencyConfig.js';

/**
 * `Idempotency-Key` for POST and PATCH (draft-ietf-httpapi-idempotency-key).
 *
 * A script or an agent that times out does not know whether its request
 * landed. Without a key the only safe move is not to retry, which for "send
 * the engine-cut command" is no answer at all. With one, the retry is safe:
 *
 * - first use: the request runs and its answer is kept for 24 hours;
 * - same key, same body, answered: the kept answer comes back, marked
 *   `Idempotent-Replayed: true`, and nothing runs twice;
 * - same key, same body, still running: 409, try again shortly;
 * - same key, different body: 422 — the client has mixed up its keys, and
 *   replaying either answer would be wrong.
 *
 * A 5xx is not kept — the work may not have happened and the client should be
 * free to retry — and neither is a refusal that says "not now" (409, 423,
 * 429): replaying "rate limited" for a day would turn a pause into a failure.
 * Nor is a body over 1 MB or a stream (see `services/idempotency/answer.ts`).
 * Requests without the header are untouched.
 *
 * The lock is taken in `preHandler`, which Fastify runs after every `onRequest`
 * hook — so after `plugins/auth.ts` has said who the caller is, whatever order
 * the plugins were registered in. Requests nobody signed (webhooks, the auth
 * endpoints) carry no credential to scope a key by and are left alone.
 *
 * Redis down is not a reason to refuse a write: the request runs without replay
 * protection, with a warning, exactly as it would without the header. The
 * request is marked `idempotencyUnprotected`, and the one kind of write that
 * may not run unprotected — a control command from a machine credential, which
 * must carry a key — reads that and answers 503 (`lib/rbac/apiScopes.ts`).
 */

async function idempotencyPlugin(fastify: FastifyInstance, options: IdempotencyPluginOptions) {
  const store = options.store ?? createRedisIdempotencyStore(fastify.redis);
  const digests = new WeakMap<FastifyRequest, () => string | undefined>();
  const holds = new WeakMap<FastifyRequest, Hold>();

  /** A disconnected ioredis queues commands and retries; answer without it instead. */
  const storeReady = () => {
    if (options.store) return true;
    const status = (fastify.redis as { status?: string }).status;
    return status === undefined || status === 'ready';
  };

  const release = async (request: FastifyRequest) => {
    const hold = holds.get(request);
    if (!hold) return;
    holds.delete(request);
    try {
      await store.release(hold.key, hold.token);
    } catch (error) {
      request.log.warn({ err: error }, 'Could not release an Idempotency-Key lock');
    }
  };

  fastify.addHook('preParsing', async (request, _reply, payload) => {
    if (!appliesTo(request.method) || request.headers[IDEMPOTENCY_HEADER] === undefined) {
      return payload;
    }
    const { stream, digest } = fingerprintStream(payload);
    digests.set(request, digest);
    return stream;
  });

  fastify.addHook('preHandler', async (request, reply) => {
    if (!appliesTo(request.method)) return;
    const reading = readIdempotencyKey(
      request.headers[IDEMPOTENCY_HEADER],
      headerCount(request.raw.rawHeaders, IDEMPOTENCY_HEADER)
    );
    if (reading.kind === 'absent') return;
    if (reading.kind === 'invalid') {
      throw new AppError(
        400,
        'INVALID_IDEMPOTENCY_KEY',
        'Idempotency-Key must be sent once, as 1 to 255 printable ASCII characters'
      );
    }

    const credential = credentialOf(request);
    const organizationId = request.organizationId;
    if (!credential || !organizationId || !request.routeOptions.url) return;

    // Multipart bodies are read by the handler, after this hook: no fingerprint
    // to compare, so no promise to make.
    if (request.headers['content-type']?.startsWith('multipart/')) return;
    const fingerprint = digests.get(request)?.() ?? EMPTY_BODY_FINGERPRINT;

    if (!storeReady()) {
      request.log.warn('Redis unavailable: Idempotency-Key ignored for this request');
      request.idempotencyUnprotected = true;
      return;
    }

    const { method, url } = request;
    const key = storageKey({ organizationId, credential, method, url, key: reading.value });
    const token = randomUUID();
    const pending = { state: 'pending' as const, fingerprint, token };

    let existing: Awaited<ReturnType<IdempotencyStore['acquire']>>;
    try {
      existing = await store.acquire(key, pending, PENDING_TTL_SECONDS);
    } catch (error) {
      request.log.warn({ err: error }, 'Idempotency store failed: Idempotency-Key ignored');
      request.idempotencyUnprotected = true;
      return;
    }

    if (!existing) {
      holds.set(request, { key, token, fingerprint });
      return;
    }
    if (existing.fingerprint !== fingerprint) {
      throw new AppError(
        422,
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used with a different request body. Send a new key for a new request.'
      );
    }
    if (existing.state === 'pending') {
      reply.header('retry-after', '1');
      throw new AppError(
        409,
        'IDEMPOTENCY_REQUEST_IN_PROGRESS',
        'A request with this Idempotency-Key is still being processed. Retry once it has finished.'
      );
    }

    reply.code(existing.status).headers(existing.headers).header('idempotent-replayed', 'true');
    return reply.send(
      existing.encoding === 'base64' ? Buffer.from(existing.body, 'base64') : existing.body
    );
  });

  fastify.addHook('onSend', async (request, reply, payload) => {
    const hold = holds.get(request);
    if (!hold) return payload;

    const status = reply.statusCode;
    const kept = status < 500 && !TRANSIENT_STATUSES.has(status) ? keepable(payload) : null;
    if (!kept) {
      await release(request);
      return payload;
    }

    holds.delete(request);
    const record: DoneRecord = {
      state: 'done',
      fingerprint: hold.fingerprint,
      status: reply.statusCode,
      headers: keptHeaders(reply),
      ...kept,
    };
    try {
      await store.complete(hold.key, record, DONE_TTL_SECONDS);
    } catch (error) {
      request.log.warn({ err: error }, 'Could not keep the answer for an Idempotency-Key');
    }
    return payload;
  });

  // Whatever never reached `onSend` — an aborted request — gives its key back.
  fastify.addHook('onResponse', async (request) => release(request));
  fastify.addHook('onRequestAbort', async (request) => release(request));
}

// No `dependencies`: the hook phases order it after auth, and the tests
// register it alone with an in-memory store. It reads `fastify.redis` at
// registration, so the app registers it after the redis plugin.
export default fp(idempotencyPlugin, { name: 'idempotency', fastify: '5.x' });
