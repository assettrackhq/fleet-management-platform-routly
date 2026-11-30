import { parseSensorStatKey, SENSOR_STAT_COLUMNS } from '@routly/shared';
import type { TFunction } from 'i18next';
import type { RecordColumn, RecordGroup, RecordSection } from '@/components/records';
import type { SensorStatValues } from '@/lib/api';
import { formatDuration, localizeUnit } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';

/**
 * Sensor statistics as record-table columns and record-panel fields (#265).
 *
 * The columns are off until a reader picks one; whatever is on screen is what
 * the list asks the server for, so a table nobody added a sensor column to
 * costs no telemetry query at all.
 */

const PREFIX = 'sensor:';

/** The chooser band the sensor columns sit in. */
export function sensorStatGroup(t: TFunction): RecordGroup {
  return { id: 'sensors', label: t('sensorStats.group') };
}

/** `Fuel consumed`, `Temperature: max`, `Door: time on`. */
function sensorStatLabel(t: TFunction, key: string): string {
  const pair = parseSensorStatKey(key);
  if (!pair) return key;
  const sensor = t(`unitSensors.types.${pair.type}`);
  // A counter's delta is the quantity itself: what was consumed, covered, run.
  if (pair.statistic === 'delta') return sensor;
  return t('sensorStats.column', {
    sensor,
    statistic: t(`sensorStats.statistics.${pair.statistic}`),
  });
}

/** A value with its unit; time on as a duration. */
export function formatSensorStat(stat: SensorStatValues[string] | undefined): string | null {
  if (!stat || stat.value === null) return null;
  if (stat.unit === 's') return formatDuration(stat.value);
  const number = formatNumber(stat.value, { maximumFractionDigits: 1 });
  return stat.unit ? `${number} ${localizeUnit(stat.unit)}` : number;
}

export function sensorStatColumns<T extends { sensorStats?: SensorStatValues }>(
  t: TFunction
): RecordColumn<T>[] {
  return SENSOR_STAT_COLUMNS.map((key) => ({
    key: `${PREFIX}${key}`,
    header: sensorStatLabel(t, key),
    group: 'sensors',
    align: 'right' as const,
    defaultVisible: false,
    render: (row: T) => {
      const text = formatSensorStat(row.sensorStats?.[key]);
      return text === null ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <span className="whitespace-nowrap tabular-nums">{text}</span>
      );
    },
  }));
}

/** The statistics the visible columns need, for the list request. */
export function requestedSensorStats(visibleKeys: readonly string[]): string[] {
  return visibleKeys.filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length));
}

/** The record's statistics as a Home section; none when the list asked for none. */
export function sensorStatSection(
  t: TFunction,
  stats: SensorStatValues | undefined
): RecordSection[] {
  const keys = Object.keys(stats ?? {});
  if (keys.length === 0) return [];
  return [
    {
      title: t('sensorStats.section'),
      defaultOpen: true,
      fields: keys.map((key) => ({
        label: sensorStatLabel(t, key),
        value: formatSensorStat(stats?.[key]) ?? '—',
      })),
    },
  ];
}
