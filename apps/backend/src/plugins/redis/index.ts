import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { config } from '../../config/env.js';
import { createCache } from './cache.js';
import { createInMemoryRedisMock } from './inMemoryRedis.js';
import { createStateManager } from './state.js';
import type { RedisPluginOptions } from './types.js';

async function redisPlugin(fastify: FastifyInstance, options: RedisPluginOptions) {
  const { url, host = 'localhost', port = 6379, password, db = 0, keyPrefix = 'routly:' } = options;

  const useMockRedis = config.NODE_ENV === 'test' && config.REDIS_MOCK;

  const redis = useMockRedis
    ? createInMemoryRedisMock()
    : url
      ? new Redis(url, { keyPrefix })
      : new Redis({
          host,
          port,
          password,
          db,
          keyPrefix,
          retryStrategy: (times) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
          },
          maxRetriesPerRequest: 3,
        });

  redis.on('connect', () => {
    fastify.log.info('Redis connected');
  });

  redis.on('error', (error) => {
    fastify.log.error({ err: error }, 'Redis error');
  });

  redis.on('close', () => {
    fastify.log.warn('Redis connection closed');
  });

  try {
    await redis.ping();
    fastify.log.info(
      { host, port, db, mock: useMockRedis },
      useMockRedis ? 'Redis mock plugin initialized' : 'Redis plugin initialized'
    );
  } catch (error) {
    fastify.log.error({ err: error }, 'Failed to connect to Redis');
    throw error;
  }

  const stateManager = createStateManager(redis, fastify.log);
  const cache = createCache(redis, fastify.log);

  fastify.decorate('redis', redis);
  fastify.decorate('stateManager', stateManager);
  fastify.decorate('cache', cache);

  fastify.addHook('onClose', async () => {
    await redis.quit();
    fastify.log.info('Redis connection closed');
  });
}

export default fp(redisPlugin, {
  name: 'redis',
  fastify: '5.x',
});
