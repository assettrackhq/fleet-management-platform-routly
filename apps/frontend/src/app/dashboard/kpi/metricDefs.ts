import type { ParseKeys } from 'i18next';
import type { MetricCategory, MetricKey } from './types';

/**
 * The builder's vocabulary.
 *
 * Every one of these is a word an operator reads — "Harsh braking", "By
 * driver", "Small" — and they are module constants, so they hold the key and
 * the component that draws them resolves it. `ParseKeys` keeps a typo a compile
 * error rather than a raw `kpiBuilder.metrics.tripCount` in a dropdown.
 */
export interface MetricDef {
  key: MetricKey;
  labelKey: ParseKeys;
  unit: string;
  category: MetricCategory;
  decimals: number;
}

export const METRIC_CATEGORIES: { key: MetricCategory; labelKey: ParseKeys }[] = [
  { key: 'trips', labelKey: 'kpiBuilder.categories.trips' },
  { key: 'speed', labelKey: 'kpiBuilder.categories.speed' },
  { key: 'safety', labelKey: 'kpiBuilder.categories.safety' },
  { key: 'idle', labelKey: 'kpiBuilder.categories.idle' },
  { key: 'fuel', labelKey: 'kpiBuilder.categories.fuel' },
  { key: 'scoring', labelKey: 'kpiBuilder.categories.scoring' },
];

export const METRICS: MetricDef[] = [
  {
    key: 'tripCount',
    labelKey: 'kpiBuilder.metrics.tripCount',
    unit: '',
    category: 'trips',
    decimals: 0,
  },
  {
    key: 'totalDistance',
    labelKey: 'kpiBuilder.metrics.totalDistance',
    unit: 'km',
    category: 'trips',
    decimals: 1,
  },
  {
    key: 'maxSpeed',
    labelKey: 'kpiBuilder.metrics.maxSpeed',
    unit: 'km/h',
    category: 'speed',
    decimals: 0,
  },
  {
    key: 'speedingCount',
    labelKey: 'kpiBuilder.metrics.speedingCount',
    unit: '',
    category: 'safety',
    decimals: 0,
  },
  {
    key: 'harshAccelerationCount',
    labelKey: 'kpiBuilder.metrics.harshAccelerationCount',
    unit: '',
    category: 'safety',
    decimals: 0,
  },
  {
    key: 'harshBrakingCount',
    labelKey: 'kpiBuilder.metrics.harshBrakingCount',
    unit: '',
    category: 'safety',
    decimals: 0,
  },
  {
    key: 'harshCorneringCount',
    labelKey: 'kpiBuilder.metrics.harshCorneringCount',
    unit: '',
    category: 'safety',
    decimals: 0,
  },
  {
    key: 'idleCount',
    labelKey: 'kpiBuilder.metrics.idleCount',
    unit: '',
    category: 'idle',
    decimals: 0,
  },
  {
    key: 'totalIdleDuration',
    labelKey: 'kpiBuilder.metrics.totalIdleDuration',
    unit: 'min',
    category: 'idle',
    decimals: 0,
  },
  {
    key: 'fuelFillCount',
    labelKey: 'kpiBuilder.metrics.fuelFillCount',
    unit: '',
    category: 'fuel',
    decimals: 0,
  },
  {
    key: 'fuelDrainCount',
    labelKey: 'kpiBuilder.metrics.fuelDrainCount',
    unit: '',
    category: 'fuel',
    decimals: 0,
  },
  {
    key: 'totalPenaltyPoints',
    labelKey: 'kpiBuilder.metrics.totalPenaltyPoints',
    unit: '',
    category: 'scoring',
    decimals: 0,
  },
  {
    key: 'driverScore',
    labelKey: 'kpiBuilder.metrics.driverScore',
    unit: '/10',
    category: 'scoring',
    decimals: 1,
  },
  {
    key: 'drivingScore',
    labelKey: 'kpiBuilder.metrics.drivingScore',
    unit: '',
    category: 'scoring',
    decimals: 0,
  },
];

export function getMetricDef(key: MetricKey): MetricDef {
  return METRICS.find((m) => m.key === key) ?? METRICS[0];
}
