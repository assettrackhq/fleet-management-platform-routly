import { describe, expect, it } from 'vitest';
import { indexAt, replayWindow } from '../replayWindow';

const NOW = new Date('2026-10-14T12:00:00.000Z');

describe('replayWindow', () => {
  it('pads a moment by ten minutes either side', () => {
    expect(replayWindow('2026-10-14T08:00:00.000Z', null, NOW)).toEqual({
      from: '2026-10-14T07:50:00.000Z',
      to: '2026-10-14T08:10:00.000Z',
    });
  });

  it('pads an interval by three minutes either side', () => {
    expect(replayWindow('2026-10-14T08:00:00.000Z', '2026-10-14T08:20:00.000Z', NOW)).toEqual({
      from: '2026-10-14T07:57:00.000Z',
      to: '2026-10-14T08:23:00.000Z',
    });
  });

  it('stops the window at now, still after its start', () => {
    const window = replayWindow('2026-10-14T11:58:00.000Z', null, NOW);
    expect(window.to).toBe(NOW.toISOString());
    expect(new Date(window.from).getTime()).toBeLessThan(new Date(window.to).getTime());
  });
});

describe('indexAt', () => {
  const track = ['08:00', '08:01', '08:02'].map((time) => ({
    timestamp: `2026-10-14T${time}:00.000Z`,
    lat: 0,
    lon: 0,
    speed: 0,
    course: 0,
  }));

  it('finds the first point at or after the moment', () => {
    expect(indexAt(track, '2026-10-14T08:00:30.000Z')).toBe(1);
    expect(indexAt(track, '2026-10-14T08:02:00.000Z')).toBe(2);
  });

  it('opens at the start without a moment, and at the end past the track', () => {
    expect(indexAt(track, undefined)).toBe(0);
    expect(indexAt(track, 'not a date')).toBe(0);
    expect(indexAt(track, '2026-10-14T09:00:00.000Z')).toBe(2);
  });
});
