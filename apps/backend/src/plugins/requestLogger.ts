import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { createLogger } from '../lib/logger/factory.js';

const SLOW_REQUEST_THRESHOLD_MS = 3000;

function getUserId(request: FastifyRequest): string | undefined {
  return request.userId || request.user?.sub;
}

function getContext(request: FastifyRequest) {
  return {
    requestId: request.id,
    method: request.method,
    url: request.url,
    userAgent: request.headers['user-agent'] || 'unknown',
    ip: request.ip,
    userId: getUserId(request),
    organizationId: request.organizationId,
  };
}

function getResponseSize(reply: FastifyReply): number | undefined {
  const length = reply.getHeader('content-length');
  if (length === undefined) return undefined;
  const value = typeof length === 'string' ? Number(length) : Number(length);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * What status this failure will actually be answered with.
 *
 * `onError` runs before the error handler has put a code on the reply, so
 * `reply.statusCode` is still 200 there — reading it first meant every failed
 * request was logged as a success, and any alert or dashboard counting 5xx in
 * these lines counted none. The error's own code is the one the handler is
 * about to use; a reply that has already been given a failing code keeps it,
 * and anything else is an error nobody classified, which is a 500.
 */
export function failureStatus(reply: Pick<FastifyReply, 'statusCode'>, error: unknown): number {
  const fromError = (error as { statusCode?: number } | null)?.statusCode;
  if (typeof fromError === 'number') return fromError;
  return reply.statusCode >= 400 ? reply.statusCode : 500;
}

function getDurationMs(request: FastifyRequest): number {
  const start = request.startTime ?? process.hrtime.bigint();
  return Number(process.hrtime.bigint() - start) / 1_000_000;
}

async function requestLoggerPlugin(fastify: FastifyInstance) {
  const logger = createLogger(fastify.log);

  fastify.addHook('onRequest', (request, reply, done) => {
    request.startTime = process.hrtime.bigint();
    reply.header('x-request-id', request.id);
    logger.info('Incoming request', getContext(request));
    done();
  });

  fastify.addHook('onResponse', (request, reply, done) => {
    const responseTime = Math.round(getDurationMs(request));
    const context = {
      ...getContext(request),
      statusCode: reply.statusCode,
      responseTime,
      responseSize: getResponseSize(reply),
    };

    logger.info('Request completed', context);

    if (responseTime > SLOW_REQUEST_THRESHOLD_MS) {
      logger.warn('Slow request detected', {
        ...context,
        threshold: SLOW_REQUEST_THRESHOLD_MS,
      });
    }

    done();
  });

  fastify.addHook('onError', (request, reply, error, done) => {
    const responseTime = Math.round(getDurationMs(request));
    logger.error('Request failed', error as Error, {
      ...getContext(request),
      statusCode: failureStatus(reply, error),
      responseTime,
    });

    done();
  });

  fastify.log.info('Request logger plugin initialized');
}

export default fp(requestLoggerPlugin, {
  name: 'requestLogger',
  fastify: '5.x',
});
