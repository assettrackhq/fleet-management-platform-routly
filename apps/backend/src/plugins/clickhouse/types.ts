import type { ClickHouseClient } from '@clickhouse/client';

export interface ClickHousePluginOptions {
  url?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Present only when the ClickHouse client plugin is registered. */
    clickhouse?: ClickHouseClient;
  }
}
