import type { IntervalStats, StatReading } from 'fleet-telematics-store';

export type { IntervalStats, StatReading, StatWindow } from 'fleet-telematics-store';

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Rows aliased `k`, `n`, `initial`, `final`, `min_v`, `max_v`, `avg_v`,
 * `delta`, `on_s`, one per window that held a reading, by key. A window with
 * none has no row and no entry: absent, not zero.
 */
export function toIntervalStats(rows: Record<string, unknown>[]): Map<string, IntervalStats> {
  const out = new Map<string, IntervalStats>();
  for (const row of rows) {
    const count = toNumber(row.n) ?? 0;
    if (count === 0) continue;
    out.set(String(row.k), {
      count,
      initial: toNumber(row.initial),
      final: toNumber(row.final),
      min: toNumber(row.min_v),
      max: toNumber(row.max_v),
      avg: toNumber(row.avg_v),
      delta: toNumber(row.delta) ?? 0,
      onSeconds: toNumber(row.on_s) ?? 0,
    });
  }
  return out;
}

/** Sorted, and only the points that can be interpolated between. */
export function calibrationPoints(reading: StatReading): { raw: number; value: number }[] {
  return [...(reading.calibration ?? [])]
    .filter((p) => Number.isFinite(p.raw) && Number.isFinite(p.value))
    .sort((a, b) => a.raw - b.raw);
}
