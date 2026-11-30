import type { ParseKeys } from 'i18next';
import type { CardConfig } from './types';

/**
 * Boards nobody has to build.
 *
 * These are clones, not a second system: a preset produces exactly what the
 * builder produces, so it can be edited, duplicated or thrown away like any
 * other card. Only metrics the backend actually computes are listed — a preset
 * for a figure that comes back empty is worse than no preset.
 */
export interface KpiPreset {
  id: string;
  labelKey: ParseKeys;
  card: Omit<CardConfig, 'id' | 'title' | 'createdAt' | 'updatedAt' | 'gridPosition' | 'dateRange'>;
}

export const KPI_PRESETS: KpiPreset[] = [
  {
    id: 'fleet-activity',
    labelKey: 'kpiBuilder.presets.fleetActivity',
    card: {
      vizType: 'singleNumber',
      metric: 'tripCount',
      grouping: 'none',
      cardWidth: 4,
      filters: {},
    },
  },
  {
    id: 'mileage',
    labelKey: 'kpiBuilder.presets.mileage',
    card: {
      vizType: 'horizontalBar',
      metric: 'totalDistance',
      grouping: 'byVehicle',
      cardWidth: 6,
      filters: {},
    },
  },
  {
    id: 'fuel',
    labelKey: 'kpiBuilder.presets.fuel',
    card: {
      vizType: 'stackedBar',
      metric: 'fuelFillCount',
      secondaryMetric: 'fuelDrainCount',
      grouping: 'byVehicle',
      cardWidth: 6,
      filters: {},
    },
  },
  {
    id: 'eco-score',
    labelKey: 'kpiBuilder.presets.ecoScore',
    card: {
      vizType: 'horizontalBar',
      metric: 'drivingScore',
      grouping: 'byDriver',
      cardWidth: 6,
      filters: {},
    },
  },
  {
    id: 'safety',
    labelKey: 'kpiBuilder.presets.safety',
    card: {
      vizType: 'sparkline',
      metric: 'speedingCount',
      grouping: 'byDay',
      cardWidth: 6,
      filters: {},
    },
  },
  {
    id: 'idling',
    labelKey: 'kpiBuilder.presets.idling',
    card: {
      vizType: 'dataTable',
      metric: 'totalIdleDuration',
      grouping: 'byVehicle',
      cardWidth: 12,
      filters: {},
    },
  },
];
