export type VisualizationType =
  | 'singleNumber'
  | 'horizontalBar'
  | 'verticalBar'
  | 'sparkline'
  | 'stackedBar'
  | 'scatterPlot'
  | 'dataTable';

export type MetricKey =
  | 'tripCount'
  | 'totalDistance'
  | 'maxSpeed'
  | 'speedingCount'
  | 'harshAccelerationCount'
  | 'harshBrakingCount'
  | 'harshCorneringCount'
  | 'idleCount'
  | 'totalIdleDuration'
  | 'fuelFillCount'
  | 'fuelDrainCount'
  | 'totalPenaltyPoints'
  | 'driverScore'
  | 'drivingScore';

export type GroupingType = 'none' | 'byVehicle' | 'byGroup' | 'byDriver' | 'byDay';

export type CardWidth = 4 | 6 | 12;

export type MetricCategory = 'trips' | 'speed' | 'safety' | 'idle' | 'fuel' | 'scoring';

export interface CardGridPosition {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardConfig {
  id: string;
  title: string;
  vizType: VisualizationType;
  metric: MetricKey;
  secondaryMetric?: MetricKey;
  grouping: GroupingType;
  cardWidth: CardWidth;
  dateRange: { from: string; to: string };
  /**
   * Set, the card follows the calendar: the last this-many days up to today,
   * whatever `dateRange` says. Picking dates in the builder pins it again.
   */
  rollingDays?: number;
  filters: {
    vehicleIds?: string[];
    groupIds?: string[];
    driverIds?: string[];
  };
  gridPosition?: CardGridPosition;
  /** False hides the card for the whole fleet. Only a manager sees it at all. */
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}
