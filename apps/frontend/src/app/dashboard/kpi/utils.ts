import type { GenerateReportRequest } from '@/lib/api/types';
import { formatDuration, localizeUnit } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { getMetricDef } from './constants';
import { resolveDateRange, toIsoEnd, toIsoStart } from './dateRange';
import type { CardConfig, GroupingType, MetricKey } from './types';

export { clearLocalCards, generateId, loadCards } from './cardStorage';
export {
  DEFAULT_ROLLING_DAYS,
  getDefaultDateRange,
  MAX_DATE_RANGE_DAYS,
  resolveDateRange,
  validateDateRange,
} from './dateRange';

// --- GroupingType → RowGroupBy ---

const GROUPING_MAP: Record<GroupingType, GenerateReportRequest['rowGroupBy']> = {
  // "none" is used for total-like widgets; backend still needs a concrete grouping key.
  none: 'VEHICLE',
  byVehicle: 'VEHICLE',
  byGroup: 'VEHICLE_GROUP',
  byDriver: 'DRIVER',
  byDay: 'DATE',
};

export function configToRequest(config: CardConfig): GenerateReportRequest {
  const { from, to } = resolveDateRange(config);
  const scope = {
    from: toIsoStart(from),
    to: toIsoEnd(to),
    vehicleIds: config.filters.vehicleIds?.length ? config.filters.vehicleIds : undefined,
    groupIds: config.filters.groupIds?.length ? config.filters.groupIds : undefined,
    driverIds: config.filters.driverIds?.length ? config.filters.driverIds : undefined,
  };

  // Driving Score lives in its own report family (the 1–10 driverScore is
  // not shown); the rows come back with `score`, normalised to the metric key in
  // `useCardData` so every visualisation keeps reading `row[metric]`.
  if (config.metric === 'drivingScore') {
    return { reportType: 'DRIVING_SCORE', rowGroupBy: GROUPING_MAP[config.grouping], ...scope };
  }

  const columns: string[] = [config.metric];
  if (config.secondaryMetric) columns.push(config.secondaryMetric);

  return {
    reportType: 'OBJECTS',
    rowGroupBy: GROUPING_MAP[config.grouping],
    columns,
    ...scope,
  };
}

// --- Metric formatting ---

export function formatMetricValue(value: number, metric: MetricKey): string {
  const def = getMetricDef(metric);
  // A fleet idles for thousands of minutes a month; "6,575 h 21 min" reads, "394,521 min" does not.
  if (def.unit === 'min' && value >= 60) return formatDuration(value * 60);
  // A tenth of a kilometre is noise once the total runs to hundreds.
  const decimals = def.unit === 'km' && value >= 100 ? 0 : def.decimals;
  const formatted = formatNumber(value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return def.unit ? `${formatted} ${localizeUnit(def.unit)}` : formatted;
}
