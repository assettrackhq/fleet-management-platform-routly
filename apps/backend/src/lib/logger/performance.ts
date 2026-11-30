import { performance } from 'node:perf_hooks';
import type { FastifyInstance } from 'fastify';
import { createLogger } from './factory.js';
import { redactObject } from './redact.js';

export interface PerformanceLog {
  operation: string;
  duration: number;
  success: boolean;
  metadata?: {
    query?: string;
    rowCount?: number;
    cacheHit?: boolean;
    retryCount?: number;
  };
}

export async function withPerformanceLog<T>(
  fastify: FastifyInstance,
  operation: string,
  fn: () => Promise<T>,
  metadata?: PerformanceLog['metadata']
): Promise<T> {
  const start = performance.now();
  const logger = createLogger(fastify.log);
  try {
    const result = await fn();
    logger.debug('Operation completed', {
      operation,
      duration: Math.round(performance.now() - start),
      success: true,
      metadata: metadata ? redactObject(metadata) : undefined,
    });
    return result;
  } catch (error) {
    logger.error('Operation failed', error instanceof Error ? error : undefined, {
      operation,
      duration: Math.round(performance.now() - start),
      success: false,
      metadata: metadata ? redactObject(metadata) : undefined,
    });
    throw error;
  }
}
