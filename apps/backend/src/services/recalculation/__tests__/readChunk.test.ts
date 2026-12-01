import type { TelemetryRow } from 'fleet-telematics-engine';
import { describe, expect, it, vi } from 'vitest';
import { readChunk } from '../readChunk.js';

const FROM = new Date('2026-10-10T06:00:00Z');
const TO = new Date('2026-10-10T12:00:00Z');

/** `count` rows a second apart from 06:00, read back as a driver does: `[from, to]`, capped. */
function store(count: number) {
  const rows = Array.from(
    { length: count },
    (_, i) =>
      ({
        ident: 'dev-1',
        timestamp: new Date(FROM.getTime() + i * 1000).toISOString(),
      }) as TelemetryRow
  );
  const getRange = vi.fn(async (_ident: string, from: Date, to: Date, limit: number) =>
    rows
      .filter((r) => {
        const t = new Date(r.timestamp).getTime();
        return t >= from.getTime() && t <= to.getTime();
      })
      .slice(0, limit)
  );
  return { rows, getRange };
}

describe('readChunk', () => {
  it.each([
    [25, 10, 3],
    [20, 10, 3],
    [9, 10, 1],
  ])('reads all %i rows in pages of %i, each once (%i reads)', async (count, limit, reads) => {
    const { rows, getRange } = store(count);
    const read = await readChunk(
      { getRange },
      [{ ident: 'dev-1', from: FROM, to: TO }],
      FROM,
      TO,
      limit
    );
    expect(read).toEqual(rows);
    expect(getRange).toHaveBeenCalledTimes(reads);
  });

  it('never reads the chunk’s end, which is the next chunk’s start', async () => {
    const { getRange } = store(3);
    await readChunk({ getRange }, [{ ident: 'dev-1', from: FROM, to: TO }], FROM, TO, 10);
    expect(getRange.mock.calls[0][2]).toEqual(new Date(TO.getTime() - 1));
  });
});
