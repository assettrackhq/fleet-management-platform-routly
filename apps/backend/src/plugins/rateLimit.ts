import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/env.js';
import { ietfRateLimitHeaders, parseWindow } from './rateLimit.headers.js';
import { buildRateLimitKey, isAdminPath, isExcludedPath, isWebhookPath } from './rateLimit.key.js';
import { createRateLimitStore } from './rateLimit.store.js';

/** Exported for its tests. */
export { buildRateLimitKey } from './rateLimit.key.js';

interface RateLimitPluginOptions {
  /** Global rate limit max requests (default: 100) */
  globalMax?: number;
  /** Rate limit time window (default: '1 minute') */
  timeWindow?: string;
  /** Webhook rate limit max requests (default: 1000) */
  webhookMax?: number;
  /** Admin route rate limit max requests (default: 30) */
  adminMax?: number;
  /** IP addresses exempt from rate limiting */
  allowList?: string[];
}

function parseAllowList(envValue?: string): string[] {
  if (!envValue) return ['127.0.0.1'];
  return envValue
    .split(',')
    .map((ip) => ip.trim())
    .filter((ip) => ip.length > 0);
}

/**
 * Rate limit plugin with separate limits for API and webhook routes
 *
 * Configuration via environment variables:
 * - RATE_LIMIT_MAX: Global API limit (default: 100)
 * - RATE_LIMIT_WINDOW: Time window (default: '1 minute')
 * - WEBHOOK_RATE_LIMIT_MAX: Webhook limit (default: 1000)
 * - RATE_LIMIT_ALLOWLIST: Comma-separated IPs exempt from limits
 *
 * Counters live in Redis when it is reachable (`rateLimit.store.ts`), so a
 * limit holds across instances and restarts; buckets are per credential
 * (`rateLimit.key.ts`); and every limited response carries both the
 * `x-ratelimit-*` and the IETF `RateLimit` headers (`rateLimit.headers.ts`).
 */
async function rateLimitPlugin(fastify: FastifyInstance, options: RateLimitPluginOptions) {
  const {
    globalMax = config.RATE_LIMIT_MAX,
    timeWindow = config.RATE_LIMIT_WINDOW,
    webhookMax = config.WEBHOOK_RATE_LIMIT_MAX,
    adminMax = config.ADMIN_RATE_LIMIT_MAX,
    allowList = parseAllowList(config.RATE_LIMIT_ALLOWLIST),
  } = options;
  const windowMs = parseWindow(timeWindow);
  const windowSeconds = windowMs ? Math.ceil(windowMs / 1000) : undefined;

  // Custom error handler for rate limit exceeded
  const onExceeded = (request: FastifyRequest, key: string) => {
    const isWebhook = isWebhookPath(request.url);
    const routeType = isWebhook ? 'webhook' : 'api';

    // Track rate limit exceeded in metrics
    if (fastify.metrics) {
      fastify.metrics.incRateLimitExceeded(routeType);
    }

    fastify.log.warn(
      {
        requestId: request.id,
        ip: request.ip,
        url: request.url,
        key,
        routeType,
      },
      'Rate limit exceeded'
    );
  };

  // Custom error response builder (RFC 7807 format)
  const errorResponseBuilder = (request: FastifyRequest, context: { max: number; ttl: number }) => {
    return {
      type: 'https://httpstatuses.com/429',
      title: 'Too Many Requests',
      status: 429,
      detail: `Rate limit exceeded. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
      instance: request.url,
      traceId: request.id,
      errorCode: 'RATE_LIMIT_EXCEEDED',
      retryAfter: Math.ceil(context.ttl / 1000),
    };
  };

  // Register rate limit plugin with dynamic max based on route
  await fastify.register(rateLimit, {
    global: true,
    // The redis plugin registers after this one; the store finds it per request.
    store: createRateLimitStore(
      () => (fastify.hasDecorator('redis') ? fastify.redis : undefined),
      fastify.log
    ),
    max: (request: FastifyRequest) => {
      // Effectively unlimited for excluded paths
      if (isExcludedPath(request.url)) {
        return 10000;
      }
      // Higher limit for webhook routes (high volume telemetry)
      if (isWebhookPath(request.url)) {
        return webhookMax;
      }
      // Stricter limit for admin routes (prevent abuse)
      if (isAdminPath(request.url)) {
        return adminMax;
      }
      return globalMax;
    },
    timeWindow: windowMs ?? timeWindow,
    allowList,
    keyGenerator: buildRateLimitKey,
    onExceeded,
    errorResponseBuilder,
    addHeadersOnExceeding: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
      'retry-after': true,
    },
  });

  fastify.addHook('onSend', async (request, reply, payload) => {
    const headers = ietfRateLimitHeaders(request.url, reply, windowSeconds);
    if (headers) reply.headers(headers);
    return payload;
  });

  fastify.log.info(
    {
      globalMax,
      timeWindow,
      webhookMax,
      adminMax,
      allowListCount: allowList.length,
    },
    'Rate limit plugin initialized'
  );
}

export default fp(rateLimitPlugin, { name: 'rateLimit', fastify: '5.x' });
