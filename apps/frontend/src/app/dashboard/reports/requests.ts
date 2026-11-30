import type { SensorStatKey } from '@routly/shared';
import type { GenerateReportRequest } from '@/lib/api';
import { type BuilderState, fitRowGroupBy } from './catalog';
import { offersSensorStats, sensorStatColumn } from './sensorStatColumns';
import type { DateRange, EventType, MetricType, ReportType, RowGroupBy } from './types';
import { buildDateBounds, mapEventType, mapRowGroupBy } from './utils';

/** Non-empty lists only: `[]` and `undefined` mean the same to the backend. */
function present(list: string[] | undefined): string[] | undefined {
  return list && list.length > 0 ? list : undefined;
}

export interface ConfigLike {
  reportType: ReportType;
  dateRange: DateRange;
  rowGroupBy?: RowGroupBy;
  selectedMetrics?: MetricType[];
  selectedSensorStats?: SensorStatKey[];
  selectedEventTypes?: EventType[];
  vehicleIds?: string[];
  groupIds?: string[];
  driverIds?: string[];
  geofenceIds?: string[];
  geofenceMode?: 'inside' | 'outside';
  severities?: string[];
  minValue?: number;
  /**
   * MAINTENANCE `createdById` user ids, for saved configs only: the builder
   * has no performer picker. The one user list a manager can read,
   * `/v1/admin/grants/users`, holds USER-role accounts alone, and managers
   * and admins log most services — a picker built on it would offer a
   * partial list and silently drop their work. A config that carries the
   * filter still gets it threaded through.
   */
  performerIds?: string[];
}

/**
 * One request shape for generate, export and save: the export endpoint
 * re-runs the report server-side, so exporting live state is
 * generate-then-export without a second round trip.
 */
export function buildGenerateRequest(config: ConfigLike): GenerateReportRequest {
  const { from, to } = buildDateBounds(config.dateRange);
  const request: GenerateReportRequest = {
    reportType: config.reportType,
    rowGroupBy: mapRowGroupBy(
      config.reportType,
      fitRowGroupBy(config.reportType, config.rowGroupBy)
    ),
    from,
    to,
    vehicleIds: present(config.vehicleIds),
    groupIds: present(config.groupIds),
    driverIds: present(config.driverIds),
  };
  if (config.reportType === 'OBJECTS') {
    const stats = offersSensorStats(
      config.reportType,
      fitRowGroupBy(config.reportType, config.rowGroupBy)
    )
      ? (config.selectedSensorStats ?? []).map(sensorStatColumn)
      : [];
    request.columns = [...(config.selectedMetrics ?? []), ...stats];
  }
  if (config.reportType === 'EVENTS') {
    const types = present(config.selectedEventTypes);
    request.eventTypes = types?.map(mapEventType);
    const geofences = present(config.geofenceIds);
    if (geofences) {
      request.geofenceIds = geofences;
      request.geofenceMode = config.geofenceMode ?? 'inside';
    }
  }
  if (config.reportType === 'VIOLATIONS') {
    const severities = present(config.severities);
    if (severities) {
      request.severities = severities as ('LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')[];
    }
    if (config.minValue !== undefined) request.minValue = config.minValue;
  }
  if (config.reportType === 'MAINTENANCE') {
    request.performerIds = present(config.performerIds);
  }
  return request;
}

/**
 * What a scheduled run replays: the live builder request minus the dates —
 * the runner works out the period from the schedule.
 */
export function buildSavedConfig(state: BuilderState): Record<string, unknown> {
  const { from: _from, to: _to, ...rest } = buildGenerateRequest(state);
  void _from;
  void _to;
  return rest as Record<string, unknown>;
}
