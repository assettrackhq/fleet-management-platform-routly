import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCHEMA_DIR } from '../../../scripts/lib/clickhouseSchema.js';

/**
 * `/api/metrics` must not reach the backend through nginx.
 *
 * `location /api/` is a prefix catch-all in both shipped configs, so every
 * backend route is public unless something above it says otherwise. `/metrics`
 * is outside the session guard — `plugins.ts` lists it in `excludePaths`
 * because Prometheus has no session — so `/api/metrics` answered 200 to anyone
 * who asked, handing out fleet size, traffic shape and which ingestion stages
 * were failing.
 *
 * Nothing legitimate used that path: Prometheus scrapes `backend:3001` over the
 * internal network. The risk is not that the carve-out is wrong, it is that a
 * later edit reorganising these files quietly drops it or narrows it, which is
 * what this catches. `METRICS_TOKEN` is the second layer, covered in
 * metrics.test.ts.
 *
 * The first version of the block was `location = /api/metrics`, which missed
 * `/api/metrics/` entirely — that spelling reached the backend and 404ed only
 * because Fastify's `ignoreTrailingSlash` defaults to false. So this asserts
 * what the pattern matches rather than how it is written.
 */

const DEPLOY_DIR = path.dirname(path.dirname(SCHEMA_DIR));
const NGINX_DIR = path.join(DEPLOY_DIR, 'docker', 'nginx');

/** The pattern of the one regex location guarding /api/metrics, if there is one. */
function metricsPattern(config: string): string | null {
  return /location\s+~\s+(\S+)\s*\{/.exec(config)?.[1] ?? null;
}

/** The body of `location <header> { ... }`, or null when there is no such block. */
function locationBody(config: string, header: string): string | null {
  const start = config.indexOf(`location ${header} {`);
  if (start === -1) return null;

  let depth = 0;
  for (let i = config.indexOf('{', start); i < config.length; i += 1) {
    if (config[i] === '{') depth += 1;
    if (config[i] === '}') {
      depth -= 1;
      if (depth === 0) return config.slice(config.indexOf('{', start) + 1, i);
    }
  }
  return null;
}

const configs = readdirSync(NGINX_DIR)
  .filter((name) => name.endsWith('.conf'))
  .map((name) => [name, readFileSync(path.join(NGINX_DIR, name), 'utf8')] as const);

describe('the nginx carve-out for /metrics', () => {
  it('finds the configs at all', () => {
    // A path that stops resolving would make every assertion below vacuous.
    expect(configs.length).toBeGreaterThanOrEqual(2);
  });

  for (const [name, config] of configs) {
    // Only the files that proxy the API have anything to carve out of.
    if (locationBody(config, '/api/') === null) continue;

    it(`${name} refuses /api/metrics and everything under it`, () => {
      const pattern = metricsPattern(config);
      expect(pattern, 'no regex location guarding /api/metrics').not.toBeNull();

      // nginx evaluates regex locations before the `/api/` prefix, and it is
      // PCRE, which for a pattern this simple is the same language as RegExp.
      const matches = new RegExp(pattern as string);

      expect(matches.test('/api/metrics')).toBe(true);
      // The one the exact match missed.
      expect(matches.test('/api/metrics/')).toBe(true);
      expect(matches.test('/api/metrics/anything')).toBe(true);

      // Precision, so the block cannot be widened into a route nobody meant to
      // take out: a sibling path that merely starts with the same letters, and
      // the rest of the API.
      expect(matches.test('/api/metrics-dashboard')).toBe(false);
      expect(matches.test('/api/health')).toBe(false);
      expect(matches.test('/api/v1/vehicles')).toBe(false);

      const block = locationBody(config, `~ ${pattern}`);
      expect(block).toMatch(/return\s+404\s*;/);
      expect(block).not.toContain('proxy_pass');
    });
  }

  it('is guarding a real catch-all', () => {
    // If `location /api/` ever stops being a catch-all — every backend route
    // enumerated instead — the loop above silently stops running.
    const guarded = configs.filter(([, config]) => locationBody(config, '/api/') !== null);
    expect(guarded.length).toBeGreaterThanOrEqual(2);
  });
});
