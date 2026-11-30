import type { ClickHouseClient } from '@clickhouse/client';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../../config/env.js';
import { createClickhouseClient } from './client.js';
import type { ClickHousePluginOptions } from './types.js';

function createMockClickHouseClient(): ClickHouseClient {
  return {
    ping: async () => ({ success: true }),
    close: async () => undefined,
    query: async () => ({ json: async <T>() => [] as T[] }),
  } as unknown as ClickHouseClient;
}

async function clickhousePlugin(fastify: FastifyInstance, options: ClickHousePluginOptions) {
  const mock = config.NODE_ENV === 'test' && config.CLICKHOUSE_MOCK;
  const client = mock ? createMockClickHouseClient() : createClickhouseClient(options);
  if (!mock) {
    try {
      await client.ping();
      fastify.log.info(
        {
          host: options.host ?? 'localhost',
          port: options.port ?? 8123,
          database: options.database ?? 'routly',
        },
        'ClickHouse plugin initialized'
      );
    } catch (error) {
      fastify.log.error({ err: error }, 'Failed to connect to ClickHouse');
      throw error;
    }
  } else {
    fastify.log.info('ClickHouse mock plugin initialized');
  }
  fastify.decorate('clickhouse', client);
  fastify.addHook('onClose', async () => {
    await client.close();
    fastify.log.info(mock ? 'ClickHouse mock connection closed' : 'ClickHouse connection closed');
  });
}

export default fp(clickhousePlugin, { name: 'clickhouse', fastify: '5.x' });
