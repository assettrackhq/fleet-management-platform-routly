import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { checkClickHouse, checkPostgres, checkRedis } from './healthCheck.checks.js';
import { ingestResponses, livenessResponses, readinessResponses } from './healthCheck.schemas.js';
import type { IngestStatus } from './ingestHealth.js';

interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  version: string;
  uptime: number;
  checks?: {
    [key: string]: {
      /** `skipped` = component not part of this deployment (e.g. no ClickHouse). */
      status: 'healthy' | 'unhealthy' | 'skipped';
      latencyMs?: number;
      error?: string;
    };
  };
  /** Present on /health/ready and /health/ingest; never changes the verdict. */
  ingest?: IngestStatus;
  services?: {
    geocoding?: {
      isRunning: boolean;
      tripsGeocoded: number;
      queueSize: number;
      errorCount: number;
      lastRunAt: string | null;
    };
  };
}

const VERSION = '0.1.0';
const startTime = Date.now();

/**
 * Health check plugin for Fastify
 *
 * Provides:
 * - GET /health - Liveness probe (fast, no dependency checks)
 * - GET /health/ready - Readiness probe (checks all dependencies)
 * - GET /health/live - Alias for liveness
 * - GET /health/ingest - Telemetry freshness, for an off-box uptime check
 */
async function healthCheckPlugin(fastify: FastifyInstance) {
  // Liveness probe - always returns OK if the server is running
  fastify.get(
    '/health',
    {
      schema: {
        operationId: 'healthCheck',
        summary: 'Liveness probe',
        description:
          'Fast liveness probe: returns status, version and uptime in seconds without checking any dependency. Unauthenticated; no side effects. For monitoring, not for application data.',
        tags: ['monitoring'],
        response: livenessResponses.response,
      },
      config: { responseSchemas: livenessResponses.check },
    },
    async (_request: FastifyRequest, _reply: FastifyReply): Promise<HealthCheckResult> => {
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: VERSION,
        uptime: Math.floor((Date.now() - startTime) / 1000),
      };
    }
  );

  // Alias for liveness
  fastify.get(
    '/health/live',
    {
      schema: { hide: true, response: livenessResponses.response },
      config: { responseSchemas: livenessResponses.check },
    },
    async () => {
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: VERSION,
        uptime: Math.floor((Date.now() - startTime) / 1000),
      };
    }
  );

  // Readiness probe - checks all dependencies
  fastify.get(
    '/health/ready',
    {
      schema: {
        operationId: 'getReadiness',
        summary: 'Readiness probe',
        description:
          'Readiness probe: pings Redis, PostgreSQL and ClickHouse (skipped when not deployed) and reports healthy, degraded or unhealthy with per-dependency latency in milliseconds. Returns 503 when unhealthy. Also includes telemetry ingest freshness, which never changes the verdict. Unauthenticated; no side effects.',
        tags: ['monitoring'],
        response: readinessResponses.response,
      },
      config: { responseSchemas: readinessResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply): Promise<HealthCheckResult> => {
      // Run all checks in parallel
      const [redis, postgres, clickhouse] = await Promise.all([
        checkRedis(fastify),
        checkPostgres(fastify),
        checkClickHouse(fastify),
      ]);

      const checks = { redis, postgres, clickhouse };
      // A skipped check is a component this deployment does not run (e.g. no
      // ClickHouse on the Postgres telemetry backend). It must not drag the
      // overall status down to "degraded", so it is excluded from the verdict.
      const active = Object.values(checks).filter((c) => c.status !== 'skipped');
      const allHealthy = active.every((c) => c.status === 'healthy');
      const anyHealthy = active.some((c) => c.status === 'healthy');

      let status: 'healthy' | 'unhealthy' | 'degraded';
      if (allHealthy) {
        status = 'healthy';
      } else if (anyHealthy) {
        status = 'degraded';
      } else {
        status = 'unhealthy';
      }

      // Get geocoding service metrics if available
      const geocodingMetrics = fastify.geocoding?.getMetrics?.();
      const services = geocodingMetrics
        ? {
            geocoding: {
              isRunning: geocodingMetrics.isRunning,
              tripsGeocoded: geocodingMetrics.tripsGeocoded,
              queueSize: geocodingMetrics.queueSize,
              errorCount: geocodingMetrics.errorCount,
              lastRunAt: geocodingMetrics.lastRunAt?.toISOString() ?? null,
            },
          }
        : undefined;

      // Reported, but deliberately excluded from `status`: an orchestrator
      // reads this endpoint to decide whether to restart or de-pool the
      // container, and silent devices are not a reason to do either. The
      // alerting path for that is /health/ingest.
      const ingest = await fastify.ingestHealth?.status();

      const result: HealthCheckResult = {
        status,
        timestamp: new Date().toISOString(),
        version: VERSION,
        uptime: Math.floor((Date.now() - startTime) / 1000),
        checks,
        ingest,
        services,
      };

      // Return 503 if not healthy
      if (status === 'unhealthy') {
        reply.code(503);
      }

      return result;
    }
  );

  // Telemetry freshness. Separate from /health/ready on purpose: this one is
  // meant to be polled from outside the box, because an alerting stack that
  // lives on the same host cannot report that host going down.
  fastify.get(
    '/health/ingest',
    {
      schema: {
        operationId: 'getIngestHealth',
        summary: 'Telemetry ingest freshness',
        description:
          'Reports whether the platform is still storing telemetry from trackers: state ok, stale or unknown, seconds since the last stored message and the staleness threshold in seconds. Returns 503 once state is stale. Unauthenticated; no side effects. Use it to check that data is flowing.',
        tags: ['monitoring'],
        response: ingestResponses.response,
      },
      config: { responseSchemas: ingestResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const ingest = await fastify.ingestHealth.status();
      if (ingest.state === 'stale') {
        reply.code(503);
      }
      return { ...ingest, timestamp: new Date().toISOString() };
    }
  );

  fastify.log.info('Health check plugin initialized');
}

export default fp(healthCheckPlugin, {
  name: 'healthCheck',
  dependencies: ['prisma', 'redis', 'telemetry', 'ingestHealth'],
  fastify: '5.x',
});
