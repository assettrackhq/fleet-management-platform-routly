import {
  CAPTURABLE_SENSOR_TYPES,
  type CapturedSensorValue,
  SENSOR_TYPES,
  type SensorType,
} from '@routly/shared';
import type { TFunction } from 'i18next';
import type { RecordColumn, RecordGroup, RecordSection } from '@/components/records';
import { localizeUnit } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';

/**
 * Sensor values captured at the moment of an event (#267), as record-table
 * columns and a record-panel section. Unlike the statistics they cost no
 * query: the event stored them when it was created, so a row has them or not.
 */

type Captured = Partial<Record<string, CapturedSensorValue>>;

const PREFIX = 'captured:';

export function capturedSensorGroup(t: TFunction): RecordGroup {
  return { id: 'captured', label: t('sensorCapture.group') };
}

/** `On` / `Off` for an on/off sensor, the number and its unit for the rest. */
export function formatCapturedValue(
  t: TFunction,
  type: string,
  captured: CapturedSensorValue | undefined
): string | null {
  if (!captured || captured.value === null) return null;
  const kind = (SENSOR_TYPES as Record<string, { value: string }>)[type]?.value;
  if (kind === 'boolean') return captured.value ? t('sensorCapture.on') : t('sensorCapture.off');
  const number = formatNumber(captured.value, { maximumFractionDigits: 1 });
  return captured.unit ? `${number} ${localizeUnit(captured.unit)}` : number;
}

export function capturedSensorColumns<T extends { sensorValues?: Captured }>(
  t: TFunction
): RecordColumn<T>[] {
  return CAPTURABLE_SENSOR_TYPES.map((type: SensorType) => ({
    key: `${PREFIX}${type}`,
    header: t('sensorCapture.column', { sensor: t(`unitSensors.types.${type}`) }),
    group: 'captured',
    align: 'right' as const,
    defaultVisible: false,
    render: (row: T) => {
      const text = formatCapturedValue(t, type, row.sensorValues?.[type]);
      return text === null ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <span className="whitespace-nowrap tabular-nums">{text}</span>
      );
    },
  }));
}

/** The record's captured values as a Home section; none when its event captured none. */
export function capturedSensorSection(t: TFunction, values: Captured | undefined): RecordSection[] {
  const types = Object.keys(values ?? {});
  if (types.length === 0) return [];
  return [
    {
      title: t('sensorCapture.section'),
      defaultOpen: true,
      fields: types.map((type) => ({
        label: t(`unitSensors.types.${type as SensorType}`),
        value: formatCapturedValue(t, type, values?.[type]) ?? '—',
      })),
    },
  ];
}
