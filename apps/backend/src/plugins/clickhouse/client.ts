import { type ClickHouseClient, createClient } from '@clickhouse/client';
import type { ClickHousePluginOptions } from './types.js';

export function createClickhouseClient(options: ClickHousePluginOptions): ClickHouseClient {
  const {
    url,
    host = 'localhost',
    port = 8123,
    username = 'default',
    password = '',
    database = 'routly',
  } = options;

  return createClient({
    url: url || `http://${host}:${port}`,
    username,
    password,
    database,
    clickhouse_settings: {
      async_insert: 1,
      /**
       * Wait for the async buffer to be flushed before the insert resolves.
       *
       * At 0 the call returned as soon as ClickHouse had accepted the rows into
       * its in-memory buffer. The webhook handler took that as stored, answered
       * the provider 200, and a flush that failed afterwards lost the batch with
       * nobody left to retry it — the provider only redelivers on a non-2xx, and
       * it had already been told success.
       *
       * The cost is the flush interval (`async_insert_busy_timeout_ms`, 200 ms by
       * default) added to a webhook that is already doing far more work than
       * that. Durability is worth 200 ms.
       */
      wait_for_async_insert: 1,
    },
  });
}
