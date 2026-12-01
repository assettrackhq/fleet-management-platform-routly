import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { createClickhouseTelemetryStore } from 'fleet-telematics-engine/clickhouse';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { config } from '../../config/env.js';
import clickhousePlugin from '../clickhouse/index.js';
import type { ClickHousePluginOptions } from '../clickhouse/types.js';
import { withLatestInRedis } from './latestInRedis.js';
import { createMockTelemetryStore } from './mock.js';
import { prismaSqlClient } from './prismaSqlClient.js';

async function telemetryPlugin(fastify: FastifyInstance, options: ClickHousePluginOptions) {
  // Explicit Postgres selection also wins in test mode: it must exercise real SQL.
  if (config.TELEMETRY_BACKEND === 'postgres') {
    fastify.decorate(
      'telemetry',
      withLatestInRedis(
        createPostgresTelemetryStore({ sql: prismaSqlClient(fastify.prisma), logger: fastify.log }),
        fastify.redis,
        fastify.log
      )
    );
    fastify.decorate('telemetryBackend', 'postgres');
    fastify.log.info('Telemetry backend: postgres');
    return;
  }

  await fastify.register(clickhousePlugin, options);
  const client = fastify.clickhouse;
  if (!client) throw new Error('ClickHouse client was not registered');
  const mock = config.NODE_ENV === 'test' && config.CLICKHOUSE_MOCK;
  fastify.decorate(
    'telemetry',
    withLatestInRedis(
      mock
        ? createMockTelemetryStore()
        : createClickhouseTelemetryStore({ client, logger: fastify.log }),
      fastify.redis,
      fastify.log
    )
  );
  fastify.decorate('telemetryBackend', 'clickhouse');
}

export default fp(telemetryPlugin, {
  name: 'telemetry',
  fastify: '5.x',
  dependencies: ['prisma', 'redis'],
});

declare module 'fastify' {
  interface FastifyInstance {
    telemetry: TelemetryStore;
    telemetryBackend: 'clickhouse' | 'postgres';
  }
}
