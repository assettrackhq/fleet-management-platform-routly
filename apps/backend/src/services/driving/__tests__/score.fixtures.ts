import type { ScoreOptions } from '../score.js';

export const OPTS: ScoreOptions = {
  metric: 'distance',
  bands: { excellent: 90, good: 75, average: 60 },
  minDistanceKm: 10,
};
