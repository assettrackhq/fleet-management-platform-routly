import crypto from 'node:crypto';
import os from 'node:os';
import Fastify, { type FastifyInstance } from 'fastify';
import { type EnvConfig, config as envConfig, getConfig } from './config/env.js';
import 'dotenv/config';
import { REDACT_PATHS } from './lib/logger/redact.js';
import { resolveTrustProxy, type TrustProxySetting, trustProxyNotice } from './lib/trustProxy.js';
import { registerAppPlugins } from './plugins.js';
import { registerAppRoutes } from './routes.js';
import { createWebhookWorker } from './services/webhookWorker.js';

export interface AppConfig {
  logger?: boolean;
  /** Overrides `TRUST_PROXY`; see `lib/trustProxy` for what the values mean. */
  trustProxy?: TrustProxySetting;
}

declare module 'fastify' {
  interface FastifyInstance {
    config: EnvConfig;
  }
  interface FastifyRequest {
    startTime?: bigint;
  }
}

export async function buildApp(config: AppConfig = {}): Promise<FastifyInstance> {
  const loadedConfig = getConfig();
  const { logger = true } = config;
  // Resolved here rather than as a parameter default so the hop-count warning
  // below only fires when the environment was actually consulted.
  const trustProxy = config.trustProxy ?? resolveTrustProxy();
  const logLevel = envConfig.LOG_LEVEL;
  const logPretty = envConfig.LOG_PRETTY;
  const version = envConfig.APP_VERSION;

  const fastify = Fastify({
    logger: logger
      ? {
          level: logLevel,
          base: {
            service: 'routly-backend',
            env: envConfig.NODE_ENV || 'development',
            version,
            hostname: os.hostname(),
            pid: process.pid,
          },
          redact: {
            paths: REDACT_PATHS,
            censor: '[REDACTED]',
          },
          ...(logPretty
            ? {
                transport: {
                  // String reference, not an import: knip cannot see it,
                  // so it is ignored in knip.json (backend workspace only).
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                  },
                },
              }
            : {}),
        }
      : false,
    trustProxy,
    genReqId: (request) => {
      const headerId = request.headers['x-request-id'];
      if (typeof headerId === 'string' && headerId.trim().length > 0) {
        return headerId;
      }
      return crypto.randomUUID();
    },
    pluginTimeout: 30000,
  });

  fastify.decorate('config', loadedConfig);

  await registerAppPlugins(fastify);
  await registerAppRoutes(fastify);

  // A numeric TRUST_PROXY is warned about here, through pino, where the
  // instance exists, not through console.warn from inside the resolver.
  if (config.trustProxy === undefined) {
    const notice = trustProxyNotice();
    if (notice) fastify.log.warn(notice);
  }

  // Webhook ingestion buffer worker: started ONLY when the buffer is enabled
  // (the plugin decorates `webhookBuffer` only then). Stopped via the onClose
  // graceful-shutdown hook, which runs before the redis plugin closes its
  // connection (hooks fire LIFO and the worker is registered after redis).
  if (fastify.webhookBuffer) {
    const worker = createWebhookWorker(fastify, fastify.webhookBuffer.config);
    worker.start();
    fastify.addHook('onClose', async () => {
      fastify.log.info('Stopping webhook ingestion buffer worker');
      await worker.stop();
    });
  }

  fastify.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      type: 'https://httpstatuses.com/404',
      title: 'Not Found',
      status: 404,
      detail: `Route ${request.method} ${request.url} not found`,
      instance: request.url,
      traceId: request.id,
      errorCode: 'NOT_FOUND',
    });
  });

  return fastify;
}
