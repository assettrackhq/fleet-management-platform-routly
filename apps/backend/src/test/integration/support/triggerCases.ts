/**
 * One case per trigger type the ingest evaluator runs, each with the config
 * Event setup saves for it and a run of messages: `fires` lists the seconds,
 * within the run, of the messages that must raise the event — every other
 * message must not. Each case reads its own raw parameter, so no case can
 * fire another.
 */

interface TriggerMessage {
  at: number;
  params: Record<string, unknown>;
  /** Inside the case's geofence; outside it otherwise. */
  inside?: boolean;
}

export interface TriggerCase {
  slug: string;
  triggerType: string;
  triggerConfig: (geofenceId: string) => Record<string, unknown>;
  messages: TriggerMessage[];
  fires: number[];
}

const run = (param: string, values: unknown[], step = 30): TriggerMessage[] =>
  values.map((value, index) => ({ at: index * step, params: { [param]: value } }));

export const TRIGGER_CASES: TriggerCase[] = [
  {
    slug: 'itest-272-threshold',
    triggerType: 'THRESHOLD',
    triggerConfig: () => ({ field: 'itest.threshold', operator: 'gt', value: 90, unit: 'km/h' }),
    messages: run('itest.threshold', [80, 90, 100]),
    fires: [60],
  },
  {
    slug: 'itest-272-range-inside',
    triggerType: 'RANGE',
    triggerConfig: () => ({ field: 'itest.range.in', min: 10, max: 20, inRange: true }),
    messages: run('itest.range.in', [5, 15, 25]),
    fires: [30],
  },
  {
    slug: 'itest-272-range-outside',
    triggerType: 'RANGE',
    triggerConfig: () => ({ field: 'itest.range.out', min: 10, max: 20, inRange: false }),
    messages: run('itest.range.out', [15, 20, 25]),
    fires: [60],
  },
  {
    slug: 'itest-272-duration',
    triggerType: 'DURATION',
    triggerConfig: () => ({
      condition: { field: 'itest.duration', operator: 'eq', value: 1 },
      minDuration: 60,
    }),
    // Held 30 s and dropped, then held from 90 s: fires once it has held a minute.
    messages: run('itest.duration', [1, 1, 0, 1, 1, 1]),
    fires: [150],
  },
  {
    slug: 'itest-272-geofence',
    triggerType: 'GEOFENCE',
    triggerConfig: (geofenceId) => ({ geofenceId, mode: 'inside' }),
    messages: [
      { at: 0, params: {} },
      { at: 30, params: {}, inside: true },
      { at: 60, params: {}, inside: true },
      { at: 90, params: {} },
    ],
    fires: [30],
  },
  {
    slug: 'itest-272-sensor-value',
    triggerType: 'SENSOR_VALUE',
    triggerConfig: () => ({ sensor: 'itest.sensor', operator: 'lte', value: 10 }),
    messages: run('itest.sensor', [40, 11, 10]),
    fires: [60],
  },
  {
    // #192: names the unit's temperature sensor, whose parameter is `itest.reefer`.
    slug: 'itest-192-sensor-by-type',
    triggerType: 'SENSOR_VALUE',
    triggerConfig: () => ({ sensor: 'temperature', operator: 'gt', value: 8 }),
    messages: run('itest.reefer', [5, 9, 7]),
    fires: [30],
  },
  {
    slug: 'itest-272-sensor-leap',
    triggerType: 'SENSOR_LEAP',
    triggerConfig: () => ({ sensor: 'itest.leap', direction: 'increase', minChange: 10 }),
    // +5, +15, -20: only the rise by at least 10 counts.
    messages: run('itest.leap', [50, 55, 70, 50]),
    fires: [60],
  },
  {
    slug: 'itest-272-digital-input',
    triggerType: 'DIGITAL_INPUT',
    triggerConfig: () => ({ inputNumber: 2, triggerOn: 'on' }),
    // Bits 0 and 1 set but not 2, then bit 2.
    messages: run('din', [0b011, 0b100]),
    fires: [30],
  },
  {
    slug: 'itest-272-expression',
    triggerType: 'EXPRESSION',
    triggerConfig: () => ({
      expression: 'load > 5 && open == 1',
      variables: { load: 'itest.expr.load', open: 'itest.expr.open' },
    }),
    messages: [
      { at: 0, params: { 'itest.expr.load': 9, 'itest.expr.open': 0 } },
      { at: 30, params: { 'itest.expr.load': 3, 'itest.expr.open': 1 } },
      { at: 60, params: { 'itest.expr.load': 9, 'itest.expr.open': 1 } },
    ],
    fires: [60],
  },
];

/** What Event setup sends for a new custom type (apps/frontend `eventTypePayload`). */
export function eventSetupPayload(c: TriggerCase, geofenceId: string) {
  return {
    name: c.slug,
    description: `Trigger shape case ${c.triggerType}`,
    severity: 'LOW',
    isActive: true,
    outputConfig: { sensors: [] },
    displayConfig: {
      showOnMap: true,
      showInUnitList: true,
      color: null,
      icon: null,
      priority: 0,
      holdMinutes: 0,
    },
    slug: c.slug,
    triggerType: c.triggerType,
    triggerConfig: c.triggerConfig(geofenceId),
    // POINT, so every message the condition holds on raises its own event.
    stateMode: 'POINT',
  };
}
