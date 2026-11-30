import path from 'node:path';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import websocket from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';
import { config } from '../config/env.js';
import { openapiDocument } from '../lib/openapi/document.js';
import { documentOperations } from '../lib/openapi/postprocess.js';
import { documentRequest } from '../lib/openapi/request.js';
import errorHandlerPlugin from './errorHandler.js';
import metricsPlugin from './metrics.js';
import rateLimitPlugin from './rateLimit.js';
import requestLoggerPlugin from './requestLogger.js';
import responseCheckPlugin from './responseCheck.js';
import { setUploadHeaders } from './uploadHeaders.js';

/** The instance-wide HTTP plugins, registered first and in this order. */
export async function registerHttpPlugins(fastify: FastifyInstance): Promise<void> {
  await fastify.register(helmet, {
    contentSecurityPolicy: false,
  });

  /**
   * Compress what goes over the wire.
   *
   * The fleet list is 23 KB of JSON for 25 vehicles and 3.2 KB gzipped, and
   * every client asks for it every 30 seconds. Nothing was compressing it:
   * production nginx gzips HTML and JavaScript but its `gzip_types` never
   * included `application/json`, and the app sent everything raw.
   *
   * Below the threshold a response is smaller than the frame it would be
   * packed into, so it is left alone.
   */
  await fastify.register(compress, {
    global: true,
    threshold: 1024,
    encodings: ['br', 'gzip', 'deflate'],
  });

  await fastify.register(cors, {
    origin: config.CORS_ORIGIN?.split(',') || ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // The instance-wide floor: one small file (the organisation logo) and a few
  // fields. A route that takes more says so per request — the maintenance
  // attachments raise `fileSize` and `files` in `request.files({ limits })`,
  // which @fastify/multipart deep-merges over these — so nothing can stream
  // a thousand parts at a route that never asked for them.
  await fastify.register(multipart, {
    limits: {
      fileSize: 500 * 1024,
      files: 1,
      fields: 10,
      parts: 20,
    },
  });

  await fastify.register(fastifyStatic, {
    root: path.join(process.cwd(), 'uploads'),
    prefix: '/uploads/',
    decorateReply: false,
    setHeaders: setUploadHeaders,
  });

  // Before the routes: `/v1/fleet/stream` upgrades on this.
  await fastify.register(websocket);

  await fastify.register(rateLimitPlugin);

  await fastify.register(requestLoggerPlugin);
  await fastify.register(metricsPlugin, { token: config.METRICS_TOKEN });
  await fastify.register(errorHandlerPlugin);

  // Response passthrough + schema checking. Registered here, with the other
  // instance-wide plugins, so it covers every route registered afterwards —
  // and the serializer swap must precede route registration to take effect.
  await fastify.register(responseCheckPlugin);

  // API docs (/docs + OpenAPI spec) expose every route/schema, so keep them off
  // in production unless an operator explicitly opts in via ENABLE_API_DOCS.
  const enableApiDocs = config.ENABLE_API_DOCS || config.NODE_ENV !== 'production';
  if (enableApiDocs) {
    await fastify.register(swagger, {
      // Request bodies and queries from `requestSchemas()` (docs only).
      transform: documentRequest,
      // Problem responses, operationIds and public-route security.
      transformObject: documentOperations,
      openapi: {
        ...openapiDocument,
        servers: [
          { url: 'http://localhost:3001', description: 'Local Development (direct)' },
          { url: '/api', description: 'Docker/Production (via Nginx)' },
        ],
      },
    });

    await fastify.register(swaggerUi, {
      routePrefix: '/docs',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: true,
      },
    });
  }
}
