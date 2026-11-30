import { useCallback, useEffect, useRef, useState } from 'react';
import type { TrackPoint } from '@/lib/api';
import {
  getTimestamp,
  interpolatePoint,
  type PlaybackControls,
  type PlaybackPoint,
  type PlaybackSpeed,
  type PlaybackState,
  SPEED_OPTIONS,
} from './playbackMath';

export type { PlaybackControls, PlaybackPoint, PlaybackState };
export { SPEED_OPTIONS };

/**
 * Replay a track. `startIndex` is where a fresh track opens — the moment a
 * link asked for — instead of its first point.
 */
export function usePlayback(track: TrackPoint[], startIndex = 0): PlaybackState & PlaybackControls {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [currentPoint, setCurrentPoint] = useState<PlaybackPoint | null>(null);

  const rafRef = useRef<number>(0);
  const lastFrameTime = useRef<number>(0);
  const accumulatedTime = useRef<number>(0);
  const indexRef = useRef(0);

  const totalSeconds =
    track.length >= 2 ? (getTimestamp(track[track.length - 1]) - getTimestamp(track[0])) / 1000 : 0;

  const elapsedSeconds =
    track.length >= 2 && currentIndex < track.length
      ? (getTimestamp(track[currentIndex]) - getTimestamp(track[0])) / 1000
      : 0;

  const progress = track.length >= 2 ? currentIndex / (track.length - 1) : 0;

  // Reset playback state when the track (or the moment to open at) changes.
  useEffect(() => {
    const start = Math.max(0, Math.min(startIndex, track.length - 1));
    setIsPlaying(false);
    indexRef.current = start;
    accumulatedTime.current = 0;
    lastFrameTime.current = 0;
    setCurrentIndex(start);

    if (track.length > 0) {
      const p = track[start];
      setCurrentPoint({
        lat: p.lat,
        lon: p.lon,
        speed: p.speed,
        course: p.course,
        timestamp: p.timestamp,
      });
    } else {
      setCurrentPoint(null);
    }
  }, [track, startIndex]);

  const animate = useCallback(
    (timestamp: number) => {
      if (!lastFrameTime.current) {
        lastFrameTime.current = timestamp;
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const delta = (timestamp - lastFrameTime.current) * playbackSpeed;
      lastFrameTime.current = timestamp;
      accumulatedTime.current += delta;

      const idx = indexRef.current;
      if (idx >= track.length - 1) {
        setIsPlaying(false);
        return;
      }

      const segmentDuration = getTimestamp(track[idx + 1]) - getTimestamp(track[idx]);
      if (segmentDuration <= 0) {
        indexRef.current = idx + 1;
        setCurrentIndex(idx + 1);
        const p = track[idx + 1];
        setCurrentPoint({
          lat: p.lat,
          lon: p.lon,
          speed: p.speed,
          course: p.course,
          timestamp: p.timestamp,
        });
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const t = Math.min(accumulatedTime.current / segmentDuration, 1);
      const interpolated = interpolatePoint(track[idx], track[idx + 1], t);
      setCurrentPoint(interpolated);

      if (t >= 1) {
        accumulatedTime.current -= segmentDuration;
        indexRef.current = idx + 1;
        setCurrentIndex(idx + 1);
      }

      rafRef.current = requestAnimationFrame(animate);
    },
    [track, playbackSpeed]
  );

  useEffect(() => {
    if (isPlaying) {
      lastFrameTime.current = 0;
      rafRef.current = requestAnimationFrame(animate);
    }
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, animate]);

  const seek = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, track.length - 1));
      indexRef.current = clamped;
      accumulatedTime.current = 0;
      setCurrentIndex(clamped);
      if (track[clamped]) {
        const p = track[clamped];
        setCurrentPoint({
          lat: p.lat,
          lon: p.lon,
          speed: p.speed,
          course: p.course,
          timestamp: p.timestamp,
        });
      }
    },
    [track]
  );

  const play = useCallback(() => {
    if (track.length < 2) return;
    if (indexRef.current >= track.length - 1) {
      seek(0);
    }
    setIsPlaying(true);
  }, [track, seek]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const toggle = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, pause, play]);

  const setSpeed = useCallback((speed: number) => {
    if (SPEED_OPTIONS.includes(speed as PlaybackSpeed)) {
      setPlaybackSpeed(speed);
    }
  }, []);

  return {
    isPlaying,
    currentIndex,
    playbackSpeed,
    currentPoint,
    progress,
    elapsedSeconds,
    totalSeconds,
    play,
    pause,
    toggle,
    seek,
    setSpeed,
  };
}
