import { beforeEach, describe, expect, it, vi } from 'vitest';

// The module reaches for native file, sharing and platform modules at import
// time; the CSV builder under test does not touch any of them.
vi.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: '' } }));
vi.mock('expo-sharing', () => ({
  isAvailableAsync: async () => false,
  shareAsync: async () => {},
}));

const platform = vi.hoisted(() => ({ OS: 'ios' }));
vi.mock('react-native', () => ({ Platform: platform }));

const { rowsToCsv } = await import('./share');

describe('rowsToCsv', () => {
  it('returns nothing for no rows', () => {
    expect(rowsToCsv([])).toBe('');
  });

  it('writes a header from the keys and one line per row', () => {
    expect(rowsToCsv([{ id: '1', name: 'Truck', distance: 12 }])).toBe(
      'id,name,distance\n1,Truck,12'
    );
  });

  it('covers keys that only later rows carry', () => {
    // A report's rows can carry different metrics. A header taken from the
    // first row alone would drop `drains` without saying so.
    const csv = rowsToCsv([
      { id: '1', name: 'A' },
      { id: '2', name: 'B', drains: 3 },
    ]);
    expect(csv).toBe('id,name,drains\n1,A,\n2,B,3');
  });

  it('quotes commas, quotes and newlines', () => {
    const csv = rowsToCsv([{ id: '1', name: 'Warsaw, PL' }]);
    expect(csv).toBe('id,name\n1,"Warsaw, PL"');

    expect(rowsToCsv([{ id: '1', name: 'He said "go"' }])).toBe('id,name\n1,"He said ""go"""');
    expect(rowsToCsv([{ id: '1', name: 'a\nb' }])).toBe('id,name\n1,"a\nb"');
  });

  it('writes null and undefined as empty rather than as words', () => {
    expect(rowsToCsv([{ id: '1', name: null as unknown as string, extra: undefined }])).toBe(
      'id,name,extra\n1,,'
    );
  });
});

describe('shareReportCsv on web', () => {
  const clicks: string[] = [];

  beforeEach(() => {
    clicks.length = 0;
    platform.OS = 'web';
    vi.stubGlobal('document', {
      createElement: () => ({
        set href(value: string) {
          clicks.push(value);
        },
        download: '',
        click: () => {},
        remove: () => {},
      }),
      body: { appendChild: () => {} },
    });
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:csv',
      revokeObjectURL: () => {},
    });
  });

  it('downloads the same CSV instead of opening a sheet that is not there', async () => {
    const { shareReportCsv } = await import('./share');
    const outcome = await shareReportCsv('Fuel', [{ id: '1', name: 'Truck' }]);
    expect(outcome).toEqual({ ok: true });
    expect(clicks).toEqual(['blob:csv']);
    platform.OS = 'ios';
  });

  it('says what there is nothing to share', async () => {
    const { shareReportCsv } = await import('./share');
    expect(await shareReportCsv('Fuel', [])).toEqual({
      ok: false,
      reason: expect.any(String),
    });
    platform.OS = 'ios';
  });
});
