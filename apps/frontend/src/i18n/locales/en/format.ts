import type { RuFormat } from '../ru/format.js';

export const enFormat: RuFormat = {
  format: {
    timeAgo: {
      justNow: 'just now',
      minutes: '{{count}} min ago',
      hours: '{{count}} h ago',
      days: '{{count}} d ago',
    },
    duration: {
      hoursMinutes: '{{hours}}h {{minutes}}m',
      hours: '{{hours}}h',
      minutes: '{{minutes}}m',
    },
    units: {
      kmh: 'km/h',
      km: 'km',
      km2: 'km²',
      m: 'm',
      m2: 'm²',
      l: 'L',
      lPer100km: 'L/100km',
      h: 'h',
      min: 'min',
      s: 's',
      ms: 'ms',
    },
    latency: {
      ms: '{{value}}ms ({{quality}})',
      seconds: '{{value}}s ({{quality}})',
      excellent: 'excellent',
      good: 'good',
      slow: 'slow',
      verySlow: 'very slow',
    },
  },
};
