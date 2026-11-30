import type { TrackPoint } from '@/lib/api';

export interface PlaybackPoint {
  lat: number;
  lon: number;
  speed: number;
  course: number;
  timestamp: string;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentIndex: number;
  playbackSpeed: number;
  currentPoint: PlaybackPoint | null;
  progress: number;
  elapsedSeconds: number;
  totalSeconds: number;
}

export interface PlaybackControls {
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (index: number) => void;
  setSpeed: (speed: number) => void;
}

/**
 * The speeds playback offers, and the only ones it accepts.
 *
 * Exported because the controls listed them too. Two lists meant the buttons
 * could offer a rate this hook would silently refuse — the guard below rejects
 * anything not in it, so a drifted copy would render a button that did nothing.
 */
export const SPEED_OPTIONS = [1, 2, 4, 8, 16] as const;

export type PlaybackSpeed = (typeof SPEED_OPTIONS)[number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolatePoint(a: TrackPoint, b: TrackPoint, t: number): PlaybackPoint {
  return {
    lat: lerp(a.lat, b.lat, t),
    lon: lerp(a.lon, b.lon, t),
    speed: lerp(a.speed, b.speed, t),
    course: lerpAngle(a.course, b.course, t),
    timestamp: t < 0.5 ? a.timestamp : b.timestamp,
  };
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + 540) % 360) - 180;
  return (a + diff * t + 360) % 360;
}

export function getTimestamp(point: TrackPoint): number {
  return new Date(point.timestamp).getTime();
}
