import type { FastifyInstance } from 'fastify';

export interface CheckResult {
  /** `skipped` = component not part of this deployment; excluded from the verdict. */
  status: 'healthy' | 'unhealthy' | 'skipped';
  latencyMs: number;
  error?: string;
}

/**
 * What a failed dependency check says on the wire, and what it says in the log.
 *
 * `/health/ready` answers anyone who can reach `/api/health`, and a driver's
 * error message names the host and port it could not reach ("Can't reach
 * database server at `postgres:5432`"). The detail goes to the log, where the
 * operator looks; the probe gets a word.
 */
function unreachable(fastify: FastifyInstance, dependency: string, error: unknown): string {
  fastify.log.warn({ err: error, dependency }, 'Readiness check failed');
  return 'unreachable';
}

/**
 * Check Redis connectivity
 */
export async function checkRedis(fastify: FastifyInstance): Promise<CheckResult> {
  const start = Date.now();
  try {
    const result = await fastify.redis.ping();
    return {
      status: result === 'PONG' ? 'healthy' : 'unhealthy',
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      latencyMs: Date.now() - start,
      error: unreachable(fastify, 'redis', error),
    };
  }
}

/**
 * Check PostgreSQL connectivity via Prisma
 */
export async function checkPostgres(fastify: FastifyInstance): Promise<CheckResult> {
  const start = Date.now();
  try {
    await fastify.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      latencyMs: Date.now() - start,
      error: unreachable(fastify, 'postgres', error),
    };
  }
}

/**
 * Check ClickHouse connectivity.
 * Reports "skipped" when telemetry lives in Postgres — there is no ClickHouse
 * to reach, and a missing optional dependency must not fail the health check.
 */
export async function checkClickHouse(fastify: FastifyInstance): Promise<CheckResult> {
  const start = Date.now();
  if (!fastify.clickhouse) {
    return { status: 'skipped', latencyMs: 0 };
  }
  try {
    await fastify.clickhouse.ping();
    return {
      status: 'healthy',
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      latencyMs: Date.now() - start,
      error: unreachable(fastify, 'clickhouse', error),
    };
  }
}
