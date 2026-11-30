import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { identWarnings } from '../identWarnings.js';

const ident = '490154203237518';
const deviceType = { vendor: 'Teltonika', protocol: 'teltonika' };
const lastSeenAt = '2025-01-01T12:00:00.000Z';

function app(received: string[] = [], timestamp = lastSeenAt) {
  return {
    telemetry: {
      getLatestPositionByIdent: vi.fn(async (key: string) =>
        received.includes(key) ? { timestamp } : null
      ),
    },
    log: { warn: vi.fn() },
  } as unknown as FastifyInstance;
}

describe('saved device identity warnings', () => {
  it('warns about malformed IMEI without rejecting the saved identity', async () => {
    expect(await identWarnings(app(), { ident: 'typo', deviceType }, null)).toEqual([
      { code: 'IDENT_FORMAT' },
      { code: 'IDENT_SILENT' },
    ]);
    expect(await identWarnings(app(), { ident: 'serial', deviceType: null }, null)).toEqual([
      { code: 'IDENT_SILENT' },
    ]);
  });

  it('reports an existing position on creation or a new binding, using its timestamp without a lookback limit', async () => {
    for (const old of [null, { ident: 'old' }]) {
      expect(await identWarnings(app([ident]), { ident, deviceType }, old)).toEqual([
        { code: 'IDENT_REPORTING', lastSeenAt },
      ]);
    }
  });

  it('does not warn when the unchanged identity has already reported', async () => {
    expect(await identWarnings(app([ident]), { ident, deviceType }, { ident })).toEqual([]);
  });

  it('interprets zone-less telemetry timestamps as UTC in a non-UTC timezone', async () => {
    vi.stubEnv('TZ', 'Europe/Warsaw');
    try {
      expect(
        await identWarnings(app([ident], '2026-10-20 22:29:57.000'), { ident, deviceType }, null)
      ).toEqual([{ code: 'IDENT_REPORTING', lastSeenAt: '2026-10-20T22:29:57.000Z' }]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('treats a malformed position timestamp as silence rather than returning invalid reporting data', async () => {
    expect(
      await identWarnings(app([ident], 'invalid timestamp'), { ident, deviceType }, null)
    ).toEqual([{ code: 'IDENT_SILENT' }]);
  });

  it('warns of silence whenever the saved ident has no position, including no ident', async () => {
    expect(await identWarnings(app(), { ident, deviceType }, null)).toEqual([
      { code: 'IDENT_SILENT' },
    ]);
    expect(await identWarnings(app(), { ident: null, deviceType: null }, null)).toEqual([
      { code: 'IDENT_SILENT' },
    ]);
    expect(await identWarnings(app(['old']), { ident, deviceType }, { ident: 'old' })).toEqual([
      { code: 'IDENT_CHANGED' },
      { code: 'IDENT_SILENT' },
    ]);
    expect(
      await identWarnings(app(['old']), { ident: null, deviceType: null }, { ident: 'old' })
    ).toEqual([{ code: 'IDENT_CHANGED' }, { code: 'IDENT_SILENT' }]);
  });

  it('reports both the old binding change and the new binding position when both have history', async () => {
    expect(
      await identWarnings(app(['old', ident]), { ident, deviceType }, { ident: 'old' })
    ).toEqual([{ code: 'IDENT_CHANGED' }, { code: 'IDENT_REPORTING', lastSeenAt }]);
  });

  it('contains telemetry lookup failures and retains the local format warning', async () => {
    const failed = app();
    vi.mocked(failed.telemetry.getLatestPositionByIdent).mockRejectedValue(new Error('offline'));
    expect(await identWarnings(failed, { ident: 'typo', deviceType }, null)).toEqual([
      { code: 'IDENT_FORMAT' },
    ]);
    expect(failed.log.warn).toHaveBeenCalledTimes(1);
  });
});
