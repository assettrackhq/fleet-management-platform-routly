import type { SensorType } from '@routly/shared';
import { fixtureUuid } from '../fixtureUuid';

/**
 * The demo's device type catalogue (#109): the four Teltonika models the demo
 * fleet's trackers are, each with a property schema so the unit panel's
 * Device section has a form to draw. The seeded production catalogue starts
 * with empty schemas; these are what a SUPER_ADMIN might have filled in.
 */

const STAMP = '2026-09-01T08:00:00.000Z';

const COMMON = [
  { key: 'apn', label: 'APN', type: 'string', required: true, help: 'Mobile data access point.' },
  {
    key: 'period',
    label: 'Report period',
    type: 'number',
    required: false,
    unit: 's',
    default: 30,
  },
  { key: 'ble', label: 'Bluetooth sensors', type: 'boolean', required: false, default: false },
  {
    key: 'mode',
    label: 'Profile',
    type: 'enum',
    required: false,
    options: ['eco', 'tracking', 'eco-drive'],
    default: 'tracking',
  },
  { key: 'smsPin', label: 'SMS PIN', type: 'secret', required: false },
] as const;

interface TemplateEntry {
  type: SensorType;
  name: string;
  parameter: string;
  unit?: string;
  config?: Record<string, unknown>;
  validator?: string;
}

/** What a unit with one of these gets in one step: the CAN basics. */
const TEMPLATE: TemplateEntry[] = [
  { type: 'speed', name: 'speed', parameter: 'position.speed', config: { unit: 'kmh' } },
  { type: 'ignition', name: 'ignition', parameter: 'engine.ignition.status' },
  {
    type: 'fuel_level',
    name: 'fuelLevel',
    parameter: 'can.fuel.level',
    unit: 'L',
    config: { type: 'percent', tankVolume: 300 },
  },
  { type: 'rpm', name: 'rpm', parameter: 'can.engine.rpm', validator: 'ignition' },
];

function type(model: string, schema: readonly object[] = COMMON) {
  return {
    id: fixtureUuid(`devtype_demo_${model.toLowerCase()}`),
    vendor: 'Teltonika',
    model,
    protocol: 'teltonika',
    propertySchema: schema.map((def) => ({ ...def })),
    parameterHints: [{ name: 'can.fuel.level', description: 'Fuel level from CAN, %' }],
    sensorTemplate: TEMPLATE.map((entry) => ({ ...entry })),
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

export const deviceTypes = [
  type('FMB140'),
  type('FMC130'),
  type('FMC650'),
  // An asset tracker on a battery: no data period, no profiles.
  type(
    'TAT141',
    COMMON.filter((def) => def.key === 'apn' || def.key === 'smsPin')
  ),
];

export type DemoDeviceType = (typeof deviceTypes)[number];

/** The catalogue type a demo tracker is, from its detail's `Teltonika FMC650`. */
export function deviceTypeNamed(name: string): DemoDeviceType | undefined {
  return deviceTypes.find((entry) => `${entry.vendor} ${entry.model}` === name);
}
