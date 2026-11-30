import type Redis from 'ioredis';

const RATE_LIMIT_KEY = 'geocoding:rate-limit';
const RATE_LIMIT_POLL_MS = 200;
const LOCAL_RATE_LIMIT_SAFETY_MS = 50;
const MAX_WAIT_MS = 30000; // Maximum 30 seconds wait time

/**
 * Rate limiter for geocoding API requests.
 * Uses Redis for distributed rate limiting across multiple instances,
 * or local timing for single-instance deployments.
 */
export class GeocodingRateLimiter {
  private lastRequestAt = 0;

  constructor(
    private readonly redis: Redis | undefined,
    private readonly instanceId: string,
    private readonly requestDelayMs: number
  ) {}

  /**
   * Wait for rate limit slot before making API request.
   * Ensures compliance with Nominatim's 1 req/sec policy.
   */
  async acquire(): Promise<void> {
    if (this.redis) {
      await this.acquireDistributed();
    } else {
      await this.acquireLocal();
    }
  }

  /**
   * Distributed rate limiting using Redis.
   * Polls until slot is available with timeout.
   * @throws Error if timeout exceeded
   */
  private async acquireDistributed(): Promise<void> {
    const startTime = Date.now();

    while (Date.now() - startTime < MAX_WAIT_MS) {
      const acquired = await this.redis!.set(
        RATE_LIMIT_KEY,
        this.instanceId,
        'PX',
        this.requestDelayMs,
        'NX'
      );
      if (acquired === 'OK') {
        return;
      }
      await delay(RATE_LIMIT_POLL_MS);
    }

    throw new Error(`Rate limiter timeout after ${MAX_WAIT_MS}ms`);
  }

  /**
   * Local rate limiting using timestamps.
   * Used when Redis is not available.
   */
  private async acquireLocal(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestAt;
    const waitMs = Math.max(0, this.requestDelayMs - elapsed + LOCAL_RATE_LIMIT_SAFETY_MS);

    if (waitMs > 0) {
      await delay(waitMs);
    }

    this.lastRequestAt = Date.now();
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
