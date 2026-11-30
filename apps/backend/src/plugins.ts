import type { FastifyInstance } from 'fastify';
import { config } from './config/env.js';
import analysisProfilePlugin from './plugins/analysisProfile.js';
import authPlugin from './plugins/auth.js';
import betterAuthHandler from './plugins/betterAuth.js';
import calculatorStatePlugin from './plugins/calculatorState.js';
import commandReconcilerPlugin from './plugins/commandReconciler.js';
import connectivityMonitorPlugin from './plugins/connectivityMonitor.js';
import eventConfigPlugin from './plugins/eventConfig.js';
import geocodingPlugin from './plugins/geocoding.js';
import geofenceConfigPlugin from './plugins/geofenceConfig.js';
import healthCheckPlugin from './plugins/healthCheck.js';
import idempotencyPlugin from './plugins/idempotency.js';
import ingestHealthPlugin from './plugins/ingestHealth.js';
import intervalSweeperPlugin from './plugins/intervalSweeper.js';
import jobRunnerPlugin from './plugins/jobRunner.js';
import mailerPlugin from './plugins/mailer.js';
import maintenanceSchedulerPlugin from './plugins/maintenanceScheduler.js';
import offlineMonitorPlugin from './plugins/offlineMonitor.js';
import prismaPlugin from './plugins/prisma.js';
import redisPlugin from './plugins/redis.js';
import { registerHttpPlugins } from './plugins/registerHttp.js';
import reportSchedulerPlugin from './plugins/reportScheduler.js';
import retentionSchedulerPlugin from './plugins/retentionScheduler.js';
import telemetryPlugin from './plugins/telemetry/index.js';
import tenantPlugin from './plugins/tenant.js';
import webhookBufferPlugin from './plugins/webhookBuffer/index.js';
import webhooksPlugin from './plugins/webhooks.js';
import oauthRoutes from './routes/oauth/index.js';
import { logCommandCapabilities } from './services/deviceCommands/index.js';

export async function registerAppPlugins(fastify: FastifyInstance): Promise<void> {
  await registerHttpPlugins(fastify);

  await fastify.register(redisPlugin, {
    url: config.REDIS_URL,
    host: config.REDIS_HOST,
    port: config.REDIS_PORT,
    password: config.REDIS_PASSWORD,
    keyPrefix: 'routly:',
  });

  // Webhook ingestion buffer (Redis Streams). Fully inert unless
  // WEBHOOK_BUFFER_ENABLED=true — see src/plugins/webhookBuffer.
  await fastify.register(webhookBufferPlugin);

  await fastify.register(prismaPlugin, {
    logQueries: config.NODE_ENV === 'development',
  });

  // Calculator state survives a Redis flush; needs both redis and prisma.
  await fastify.register(calculatorStatePlugin);

  // Telemetry storage. Registered AFTER prisma because the Postgres backend
  // (TELEMETRY_BACKEND=postgres) stores points through fastify.prisma.
  await fastify.register(telemetryPlugin, {
    url: config.CLICKHOUSE_URL,
    host: config.CLICKHOUSE_HOST,
    port: config.CLICKHOUSE_PORT,
    username: config.CLICKHOUSE_USER,
    password: config.CLICKHOUSE_PASSWORD,
    database: config.CLICKHOUSE_DATABASE,
  });

  await fastify.register(ingestHealthPlugin);

  await fastify.register(eventConfigPlugin);
  await fastify.register(geofenceConfigPlugin);
  await fastify.register(analysisProfilePlugin);
  await fastify.register(geocodingPlugin);
  await fastify.register(webhooksPlugin);
  // After redis, so the send throttle can be shared across instances.
  await fastify.register(mailerPlugin);
  await fastify.register(healthCheckPlugin);
  // After prisma and redis: it reads saved reports and takes a shared lock.
  await fastify.register(reportSchedulerPlugin);
  await fastify.register(retentionSchedulerPlugin);
  // After the mailer: a reminder goes out by email where somebody asked for it.
  await fastify.register(maintenanceSchedulerPlugin);
  // After prisma: claims and runs queued /v1/jobs work in-process.
  await fastify.register(jobRunnerPlugin);

  // Said once at boot, so an operator learns which gateways can be sent to
  // before the day they need to stop a vehicle.
  logCommandCapabilities(fastify);
  await fastify.register(connectivityMonitorPlugin);
  // After prisma and redis: reads the fleet, takes a shared lock per tick.
  await fastify.register(offlineMonitorPlugin);
  await fastify.register(intervalSweeperPlugin);
  await fastify.register(commandReconcilerPlugin);

  // Better Auth request handler (mounted at /auth/*), then the session guard.
  await fastify.register(betterAuthHandler);
  await fastify.register(authPlugin, {
    excludePaths: [
      '/health',
      '/webhook',
      '/docs',
      '/metrics',
      '/uploads',
      '/auth',
      // The sign-in page asks this before there is a session to check. The
      // match is by prefix, so nothing else may be mounted under it.
      '/v1/auth/providers',
    ],
  });

  await fastify.register(tenantPlugin);

  // After redis and auth: an Idempotency-Key is scoped by the caller's
  // credential, which only exists once the session guard has run.
  await fastify.register(idempotencyPlugin);

  // OAuth discovery (/.well-known/oauth-*, public) and connected apps. After the
  // auth plugin so its hook covers them; the discovery paths are in
  // DEFAULT_EXCLUDED_PATHS. See lib/oauth/provider.ts.
  await fastify.register(oauthRoutes);
}
