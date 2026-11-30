import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePlayback } from '@/hooks/usePlayback';
import { indexAt } from '../replayWindow';

const track = ['08:00', '08:01', '08:02', '08:03'].map((time, index) => ({
  timestamp: `2026-10-14T${time}:00.000Z`,
  lat: 59 + index / 100,
  lon: 18,
  speed: index * 10,
  course: 0,
}));

describe('playback opened at a moment', () => {
  it('starts on the point the link named, paused', () => {
    const start = indexAt(track, '2026-10-14T08:01:30.000Z');
    const { result } = renderHook(() => usePlayback(track, start));

    expect(result.current.currentIndex).toBe(2);
    expect(result.current.currentPoint?.timestamp).toBe('2026-10-14T08:02:00.000Z');
    expect(result.current.elapsedSeconds).toBe(120);
    expect(result.current.isPlaying).toBe(false);
  });

  it('starts at the beginning without one', () => {
    const { result } = renderHook(() => usePlayback(track));
    expect(result.current.currentIndex).toBe(0);
  });
});
