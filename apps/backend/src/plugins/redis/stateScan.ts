import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';

export async function getAllStates<T>(
  redis: Redis,
  logger: FastifyInstance['log'],
  calculatorName: string,
  limit: number = 1000
): Promise<Map<string, T>> {
  const pattern = `state:${calculatorName}:*`;
  const result = new Map<string, T>();
  const keys: string[] = [];

  const stream = redis.scanStream({
    match: pattern,
    count: 100,
  });

  await new Promise<void>((resolve, reject) => {
    stream.on('data', (batch: string[]) => {
      for (const key of batch) {
        if (keys.length < limit) {
          keys.push(key);
        }
      }
      if (keys.length >= limit) {
        stream.destroy();
      }
    });
    stream.on('end', () => resolve());
    stream.on('error', (err) => reject(err));
    stream.on('close', () => resolve());
  });

  if (keys.length > 0) {
    const values = await redis.mget(...keys);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const data = values[i];
      if (data) {
        try {
          const deviceKey = key.split(':').pop() || '0';
          result.set(deviceKey, JSON.parse(data) as T);
        } catch (error) {
          logger.warn({ key, error }, 'Failed to parse state JSON in getAllStates, skipping');
        }
      }
    }
  }

  return result;
}
