import type { RuSensorStats } from '../ru/sensorStats.js';

export const enSensorStats: RuSensorStats = {
  sensorStats: {
    group: 'Sensors',
    section: 'Sensors',
    column: '{{sensor}}: {{statistic}}',
    statistics: {
      initial: 'start',
      final: 'end',
      min: 'min',
      max: 'max',
      avg: 'average',
      delta: 'over the period',
      timeOn: 'time on',
    },
  },
};
