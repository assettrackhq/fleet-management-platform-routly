import { describe, expect, it } from 'vitest';
import type { Event } from '@/types';
import { eventMetrics, eventSpan, type MetricFormatters } from './eventDetail';

const event = (
  type: Event['type'],
  data: Record<string, unknown> = {},
  rest: Partial<Event> = {}
): Event => ({
  id: 'evt_1',
  vehicleId: 'veh_1',
  type,
  timestamp: '2026-08-15T10:30:00.000Z',
  data,
  createdAt: '2026-08-15T10:30:00.000Z',
  ...rest,
});

/** The reader's units, stubbed: these come from the settings store at render. */
const fmt: MetricFormatters = {
  distance: (km) => `${km} km`,
  volume: (litres) => `${litres} L`,
  speed: (kmh) => `${Math.round(kmh)} km/h`,
};

describe('eventSpan', () => {
  it('reads a span start-first although it is stored end-first', () => {
    const span = eventSpan(
      event('TRIP_END', { startTimestamp: '2026-08-15T09:00:00.000Z', duration: 5400 })
    );
    expect(span.startedAt).toBe('2026-08-15T09:00:00.000Z');
    expect(span.endedAt).toBe('2026-08-15T10:30:00.000Z');
  });

  it('leaves an instant event with no end', () => {
    const span = eventSpan(event('HARSH_BRAKING', { gForce: 0.42 }));
    expect(span.startedAt).toBe('2026-08-15T10:30:00.000Z');
    expect(span.endedAt).toBeNull();
  });

  it('prefers the end the API sends over the one inferred from the payload', () => {
    const span = eventSpan(
      event(
        'IDLE_END',
        { startTimestamp: '2026-08-15T09:00:00.000Z' },
        { endTimestamp: '2026-08-15T09:45:00.000Z' }
      )
    );
    expect(span.endedAt).toBe('2026-08-15T09:45:00.000Z');
  });

  it('takes the first point from the event and the last from its payload', () => {
    const span = eventSpan(
      event('TRIP_END', { endLat: 52.4064, endLon: 16.9252 }, { lat: 52.2297, lon: 21.0122 })
    );
    expect(span.from).toEqual({ lat: 52.2297, lon: 21.0122 });
    expect(span.to).toEqual({ lat: 52.4064, lon: 16.9252 });
  });

  it('rejects the null island, which is what a tracker with no fix reports', () => {
    expect(eventSpan(event('STOP', {}, { lat: 0, lon: 0 })).from).toBeNull();
  });

  it('leaves the second point empty for the calculators that keep one', () => {
    expect(eventSpan(event('IDLE_END', { duration: 600 }, { lat: 52.2, lon: 21 })).to).toBeNull();
  });
});

describe('eventMetrics', () => {
  it('reads a trip as its four figures, in the reader units', () => {
    const metrics = eventMetrics(
      event('TRIP_END', { duration: 5400, distance: 42.5, avgMovingSpeed: 48, maxSpeed: 112 }),
      fmt
    );
    expect(metrics.map((metric) => [metric.label, metric.value])).toEqual([
      ['Duration', '1h 30m'],
      ['Distance', '42.5 km'],
      ['Avg speed', '48 km/h'],
      ['Top speed', '112 km/h'],
    ]);
  });

  it('reads speeding as how far over, not only how fast', () => {
    const metrics = eventMetrics(
      event('SPEEDING_END', { duration: 180, maxSpeed: 112, maxExcessSpeed: 22, threshold: 90 }),
      fmt
    );
    expect(metrics.map((metric) => metric.key)).toEqual(['duration', 'maxSpeed', 'over', 'limit']);
  });

  it('reads a refuel as the litres and what the tank went to', () => {
    const metrics = eventMetrics(
      event('FUEL_FILL', { fillAmount: 48.2, previousLevel: 12, newLevel: 60.2 }),
      fmt
    );
    expect(metrics.map((metric) => metric.value)).toEqual(['48.2 L', '12 L → 60.2 L']);
  });

  it('drops a figure the producer did not send rather than showing a dash', () => {
    expect(eventMetrics(event('IDLE_END', {}), fmt)).toEqual([]);
  });

  it('still finds the figures in a type it has never heard of', () => {
    const metrics = eventMetrics(event('TOW_DETECTED', { duration: 90, distance: 1.2 }), fmt);
    expect(metrics.map((metric) => metric.value)).toEqual(['1m', '1.2 km']);
  });
});
