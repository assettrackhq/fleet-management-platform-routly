import { expect, it } from 'vitest';
import { call, describeIntegration, registerFixtures } from './devices.fixture.js';

describeIntegration('Device identity diagnostics after webhook ingestion', () => {
  registerFixtures('test-device-ident-warnings');

  it('reports stored telemetry only for the exact saved ident and keeps saves successful', async () => {
    const ident = `reporting-${Date.now()}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const webhook = await call('POST', '/webhook/flespi', 'ADMIN', [
      {
        ident,
        timestamp,
        'position.latitude': 52.2,
        'position.longitude': 21,
      },
    ]);
    expect(webhook.statusCode, webhook.body).toBe(200);
    const reporting = await call('POST', '/v1/devices', 'ADMIN', { ident });
    expect(reporting.statusCode, reporting.body).toBe(201);
    expect(reporting.json().warnings).toEqual([
      { code: 'IDENT_REPORTING', lastSeenAt: new Date(timestamp * 1000).toISOString() },
    ]);
    const silent = await call('POST', '/v1/devices', 'ADMIN', { ident: `silent-${Date.now()}` });
    expect(silent.statusCode, silent.body).toBe(201);
    expect(silent.json().warnings).toEqual([{ code: 'IDENT_SILENT' }]);
    expect(JSON.stringify(silent.json().warnings)).not.toContain(ident);
  });
});
