import type { TFunction } from 'i18next';
import type { CardConfig, GroupingType, MetricKey, VisualizationType } from './types';
import { DEFAULT_ROLLING_DAYS, generateId, getDefaultDateRange } from './utils';

/**
 * The board an empty dashboard offers to lay out in one click.
 *
 * Built only from what every fleet with trackers produces — trips, distance,
 * speeding, harsh braking, idling. Driver and fuel cards are left to the
 * presets: a fleet without driver identification or fuel sensors would open
 * its first dashboard on a row of empty charts. Every card follows the last
 * thirty days, so the board stays current without anyone touching it.
 */
type StarterKey =
  | 'trips'
  | 'distance'
  | 'speeding'
  | 'idle'
  | 'tripsPerDay'
  | 'speedingPerDay'
  | 'distanceByVehicle'
  | 'speedingByVehicle'
  | 'brakingByVehicle'
  | 'idleByVehicle';
type Cell = [x: number, y: number, w: number, h: number];

interface StarterCard {
  key: StarterKey;
  vizType: VisualizationType;
  metric: MetricKey;
  grouping: GroupingType;
  at: Cell;
}

const card = (
  key: StarterKey,
  vizType: VisualizationType,
  metric: MetricKey,
  grouping: GroupingType,
  at: Cell
): StarterCard => ({ key, vizType, metric, grouping, at });

const STARTER_CARDS: StarterCard[] = [
  // The four headline figures, one row.
  card('trips', 'singleNumber', 'tripCount', 'none', [0, 0, 3, 2]),
  card('distance', 'singleNumber', 'totalDistance', 'none', [3, 0, 3, 2]),
  card('speeding', 'singleNumber', 'speedingCount', 'none', [6, 0, 3, 2]),
  card('idle', 'singleNumber', 'totalIdleDuration', 'none', [9, 0, 3, 2]),
  // How the month went, day by day.
  card('tripsPerDay', 'verticalBar', 'tripCount', 'byDay', [0, 2, 8, 6]),
  card('speedingPerDay', 'sparkline', 'speedingCount', 'byDay', [8, 2, 4, 6]),
  // Which vehicles it came from.
  card('distanceByVehicle', 'horizontalBar', 'totalDistance', 'byVehicle', [0, 8, 6, 7]),
  card('speedingByVehicle', 'horizontalBar', 'speedingCount', 'byVehicle', [6, 8, 6, 7]),
  card('brakingByVehicle', 'horizontalBar', 'harshBrakingCount', 'byVehicle', [0, 15, 6, 7]),
  card('idleByVehicle', 'dataTable', 'totalIdleDuration', 'byVehicle', [6, 15, 6, 7]),
];

export function buildStarterBoard(t: TFunction): CardConfig[] {
  const now = new Date().toISOString();
  return STARTER_CARDS.map(({ key, vizType, metric, grouping, at: [x, y, w, h] }) => ({
    id: generateId(),
    title: t(`kpiBuilder.starter.${key}`),
    vizType,
    metric,
    grouping,
    // The span itself, as a saved layout writes it, so a viewer with no
    // placement of their own still gets the rows packed the same way.
    cardWidth: w as CardConfig['cardWidth'],
    dateRange: getDefaultDateRange(),
    rollingDays: DEFAULT_ROLLING_DAYS,
    filters: {},
    gridPosition: { x, y, w, h },
    createdAt: now,
    updatedAt: now,
  }));
}
