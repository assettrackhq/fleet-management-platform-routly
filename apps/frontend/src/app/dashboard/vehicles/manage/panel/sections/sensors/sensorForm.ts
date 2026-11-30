import { SENSOR_TYPES, type SensorType } from '@routly/shared';
import type { UnitSensor, UnitSensorInput } from '@/lib/api';

/**
 * A sensor in the editor's shape: numbers as the text the inputs hold, the
 * calculation table as rows, and `config` kept whole so a setting the editor
 * does not draw (a mapping's `states`, say) survives an edit untouched.
 */
export interface SensorFormValues {
  type: SensorType;
  name: string;
  parameter: string;
  formula: boolean;
  unit: string;
  description: string;
  validatorId: string;
  minValue: string;
  maxValue: string;
  lowerBound: string;
  upperBound: string;
  smoothing: string;
  showInTooltip: boolean;
  showInTable: boolean;
  table: { x: string; y: string }[];
  fallbacks: string;
  config: Record<string, unknown>;
}

const text = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

const number = (value: string): number | null => {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export function fromSensor(sensor: UnitSensor): SensorFormValues {
  const { fallbacks, ...config } = sensor.config as Record<string, unknown>;
  return {
    type: sensor.type,
    name: sensor.name,
    parameter: sensor.parameter,
    formula: config.mode === 'virtual',
    unit: sensor.unit ?? '',
    description: sensor.description ?? '',
    validatorId: sensor.validatorId ?? '',
    minValue: text(sensor.minValue),
    maxValue: text(sensor.maxValue),
    lowerBound: text(sensor.lowerBound),
    upperBound: text(sensor.upperBound),
    smoothing: text(sensor.smoothing),
    showInTooltip: sensor.showInTooltip,
    showInTable: sensor.showInTable,
    table: sensor.calculationTable.map((p) => ({ x: String(p.x), y: String(p.y) })),
    fallbacks: Array.isArray(fallbacks) ? fallbacks.join(', ') : '',
    config,
  };
}

/** A name an expression can read, from the type: `fuel_level` → `fuelLevel2` when taken. */
export function suggestName(type: SensorType, taken: string[]): string {
  const base = type.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}${n}`)) n += 1;
  return `${base}${n}`;
}

export function blankSensor(type: SensorType, taken: string[]): SensorFormValues {
  return {
    type,
    name: suggestName(type, taken),
    parameter: '',
    formula: false,
    unit: (SENSOR_TYPES[type] as { unit?: string }).unit ?? '',
    description: '',
    validatorId: '',
    minValue: '',
    maxValue: '',
    lowerBound: '',
    upperBound: '',
    smoothing: '0',
    showInTooltip: true,
    showInTable: true,
    table: [],
    fallbacks: '',
    config: {},
  };
}

export function toSensorInput(values: SensorFormValues): UnitSensorInput {
  const { mode, ...rest } = values.config as { mode?: string };
  const fallbacks = values.fallbacks
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const keptMode = values.formula ? 'virtual' : mode === 'virtual' ? undefined : mode;
  return {
    type: values.type,
    name: values.name.trim(),
    parameter: values.parameter.trim(),
    unit: values.unit.trim() || null,
    description: values.description.trim() || null,
    validatorId: values.validatorId || null,
    minValue: number(values.minValue),
    maxValue: number(values.maxValue),
    lowerBound: number(values.lowerBound),
    upperBound: number(values.upperBound),
    smoothing: number(values.smoothing) ?? 0,
    showInTooltip: values.showInTooltip,
    showInTable: values.showInTable,
    calculationTable: values.table
      .map((row) => ({ x: number(row.x), y: number(row.y) }))
      .filter((p): p is { x: number; y: number } => p.x !== null && p.y !== null),
    config: {
      ...rest,
      ...(keptMode ? { mode: keptMode } : {}),
      ...(fallbacks.length ? { fallbacks } : {}),
    } as UnitSensorInput['config'],
  };
}
