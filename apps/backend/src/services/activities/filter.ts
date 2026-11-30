export const METRIC_OPERATORS = ['gt', 'gte', 'lt', 'lte', 'eq'] as const;

export interface MetricCondition {
  name: string;
  op: (typeof METRIC_OPERATORS)[number];
  value: number;
}

/** The filters an activity summary reads from a parsed request. */
export interface ActivityFilter {
  driverId?: string;
  types?: string[];
  severity?: string;
  active?: boolean;
  geofenceId?: string;
  metric?: MetricCondition[];
  from?: Date;
  to?: Date;
}
