import { describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import { evaluateGeofence } from '../evaluators/geofence.js';

/**
 * A geofence trigger pointing at a zone that no longer exists.
 *
 * This is ordinary configuration drift and the evaluator is meant to note it
 * once and move on. Instead it lifted the log method off the logger —
 * `(logger?.debug ?? logger?.warn)?.(…)` — and called it detached, which throws
 * inside pino because its own `this` carries the message prefix. The throw
 * escaped `evaluateTrigger`, so one stale geofence config silenced every
 * configurable-trigger event for the whole batch: on a live webhook the reply
 * read `events: 0, errors: 1`.
 */

/** A logger whose methods need their `this`, exactly as pino's do. */
function pinoLikeLogger() {
  const calls: string[] = [];
  return {
    prefix: 'test',
    calls,
    debug(_payload: unknown, message?: string) {
      // Reading `this` is what breaks when the method is called detached.
      calls.push(`${this.prefix}:${message ?? ''}`);
    },
    warn(_payload: unknown, message?: string) {
      calls.push(`${this.prefix}:warn:${message ?? ''}`);
    },
  };
}

const message = (): NormalizedMessage =>
  ({
    ident: '1001',
    timestamp: new Date('2026-08-15T10:00:00Z'),
    lat: 59.9,
    lon: 30.3,
    speed: 40,
    ignition: true,
  }) as NormalizedMessage;

describe('geofence evaluator with a missing zone', () => {
  it('logs through the logger rather than off it', () => {
    const logger = pinoLikeLogger();
    const state: Record<string, unknown> = {};

    expect(() =>
      evaluateGeofence(message(), { geofenceId: 'gone' } as never, state as never, [], logger)
    ).not.toThrow();

    expect(logger.calls).toHaveLength(1);
    expect(logger.calls[0]).toContain('geofence not found');
  });

  it('does not trigger, and does not need a logger at all', () => {
    const state: Record<string, unknown> = {};

    const result = evaluateGeofence(
      message(),
      { geofenceId: 'gone' } as never,
      state as never,
      [],
      undefined
    );

    expect(result.triggered).toBe(false);
  });
});
