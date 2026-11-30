import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import metricsPlugin from '../metrics.js';

/**
 * The exposition endpoint, end to end.
 *
 * `prom-client` was deprecated in favour of `@prometheus-io/client`, the same
 * codebase under the Prometheus organisation, and nothing here covered the
 * plugin — a swapped client that silently exported no metrics would have passed
 * type-check, lint, the suite and the build. Scraping the endpoint is the only
 * assertion that means anything: it is the exact text Prometheus reads.
 *
 * `defaultMetrics: false` keeps the output to what this file puts there. The
 * registry is module-level, so the counters survive between cases and the
 * assertions are written to allow that.
 */

async function buildApp(endpoint = '/metrics', token?: string) {
  const app = Fastify();
  await app.register(metricsPlugin, { defaultMetrics: false, endpoint, token });
  app.get('/v1/vehicles/:id', async () => ({ ok: true }));
  await app.ready();
  return app;
}

describe('metrics plugin', () => {
  it('serves the Prometheus exposition format', async () => {
    const app = await buildApp();

    app.metrics.incWebhookMessages(3);
    app.metrics.incWebhookEvents('overspeed', 2);
    app.metrics.incWebhookErrors('decode');

    const response = await app.inject({ method: 'GET', url: '/metrics' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.body).toContain('# TYPE routly_webhook_messages_total counter');
    expect(response.body).toContain('routly_webhook_messages_total 3');
    expect(response.body).toContain('routly_webhook_events_generated_total{type="overspeed"} 2');
    expect(response.body).toContain('routly_webhook_errors_total{stage="decode"} 1');

    await app.close();
  });

  it('labels a request by its route rather than its ids', async () => {
    const app = await buildApp();

    await app.inject({ method: 'GET', url: '/v1/vehicles/77d42c42-8543-5202-9978-f227f5acf70f' });

    const response = await app.inject({ method: 'GET', url: '/metrics' });

    // The UUID is collapsed, so one vehicle does not get its own time series.
    expect(response.body).toContain('route="/v1/vehicles/:id"');
    expect(response.body).not.toContain('77d42c42-8543-5202-9978-f227f5acf70f');
    expect(response.body).toContain('# TYPE routly_http_request_duration_ms histogram');

    await app.close();
  });

  it('does not count scrapes of the endpoint itself', async () => {
    const app = await buildApp('/internal-metrics');

    await app.inject({ method: 'GET', url: '/internal-metrics' });
    const response = await app.inject({ method: 'GET', url: '/internal-metrics' });

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain('route="/internal-metrics"');

    await app.close();
  });

  /**
   * The endpoint is outside the session guard — `plugins.ts` excludes it,
   * because a scraper has no session — so this token is the only thing between
   * a request that reaches the port and the numbers. It went public once:
   * nginx's `/api/` catch-all proxied `/api/metrics` straight through.
   */
  describe('scrape authentication', () => {
    // Words, not 32 random hex characters. The realistic-looking value that was
    // here read as a credential to gitleaks' generic-api-key rule and failed the
    // secret scan — a synthetic fixture is not worth teaching the scanner to
    // ignore, and nothing in these cases depends on the token's shape.
    const TOKEN = 'metrics-token-for-this-test-only';

    it('stays open when no token is configured', async () => {
      const app = await buildApp();

      const response = await app.inject({ method: 'GET', url: '/metrics' });

      expect(response.statusCode).toBe(200);

      await app.close();
    });

    it('serves a scrape carrying the right bearer token', async () => {
      const app = await buildApp('/metrics', TOKEN);

      const response = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: `Bearer ${TOKEN}` },
      });

      expect(response.statusCode).toBe(200);
      expect(response.body).toContain('# TYPE routly_webhook_messages_total counter');

      await app.close();
    });

    it('refuses a scrape with no Authorization header', async () => {
      const app = await buildApp('/metrics', TOKEN);

      const response = await app.inject({ method: 'GET', url: '/metrics' });

      expect(response.statusCode).toBe(401);
      expect(response.headers['www-authenticate']).toBe('Bearer');
      expect(response.body).not.toContain('routly_');

      await app.close();
    });

    it('refuses a wrong token, and one of a different length', async () => {
      const app = await buildApp('/metrics', TOKEN);

      // Same length: the comparison is the only thing rejecting this.
      const sameLength = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: `Bearer ${'0'.repeat(TOKEN.length)}` },
      });
      expect(sameLength.statusCode).toBe(401);

      // Different length: `crypto.timingSafeEqual` throws on mismatched
      // buffers, so without the length check first this was a 500 — which
      // tells an attacker the length of the token.
      const shorter = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: 'Bearer short' },
      });
      expect(shorter.statusCode).toBe(401);

      await app.close();
    });

    it('does not accept the token by any scheme but Bearer', async () => {
      const app = await buildApp('/metrics', TOKEN);

      for (const authorization of [TOKEN, `Basic ${TOKEN}`, `bearer ${TOKEN}`]) {
        const response = await app.inject({
          method: 'GET',
          url: '/metrics',
          headers: { authorization },
        });
        expect(response.statusCode).toBe(401);
      }

      await app.close();
    });

    it('treats a blank token as no token rather than as a secret', async () => {
      // `METRICS_TOKEN=` in an env file arrives as an empty string. Comparing
      // against it would have let `Authorization: Bearer ` through as valid.
      const app = await buildApp('/metrics', '   ');

      const anonymous = await app.inject({ method: 'GET', url: '/metrics' });
      expect(anonymous.statusCode).toBe(200);

      await app.close();
    });
  });
});
