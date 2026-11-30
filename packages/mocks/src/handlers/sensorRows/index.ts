import {
  CHANNEL_NAMES,
  CHANNEL_TYPES,
  SENSOR_TYPES,
  type SensorChannel,
  type SensorType,
} from '@routly/shared';
import { iso, type vehicles } from '../../data';
import { trackerPresets } from '../../operations/trackers';

type Vehicle = (typeof vehicles)[number];
type Row = Record<string, unknown> & { id: string; type: SensorType; name: string; index: number };

export const lists = new Map<string, Row[]>();
/** Units given their own list by a write; the rest read the shared mapping. */
export const own = new Set<string>();
let next = 1;

export function row(vehicle: Vehicle, fields: Partial<Row> & Pick<Row, 'type' | 'name'>): Row {
  const now = iso(new Date());
  return {
    id: fixtureUuid(`sensor_${next++}`),
    vehicleId: vehicle.id,
    index: 1,
    parameter: '',
    unit: (SENSOR_TYPES[fields.type] as { unit?: string }).unit ?? null,
    calculationTable: [],
    lowerBound: null,
    upperBound: null,
    minValue: null,
    maxValue: null,
    smoothing: 0,
    validatorId: null,
    showInTooltip: true,
    showInTable: true,
    description: null,
    config: {},
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}

const channelOf = (r: Row) => {
  const channel = (SENSOR_TYPES[r.type] as { channel?: SensorChannel }).channel;
  return channel && r.index === 1 && !(r.config as { mode?: string }).mode
    ? CHANNEL_NAMES[channel]
    : null;
};
export const present = (r: Row) => ({ ...r, channel: channelOf(r) });

export function listOf(vehicle: Vehicle): Row[] {
  let list = lists.get(vehicle.id);
  if (!list) {
    const mapping: Record<string, unknown> = trackerPresets[0].sensors;
    list = Object.entries(CHANNEL_TYPES).flatMap(([channel, type]) => {
      if (vehicle.assetClass === 'UNPOWERED' && (channel === 'fuel' || channel === 'ignition'))
        return [];
      const value = mapping[channel] as Record<string, unknown> | null | undefined;
      if (!value || typeof value.source !== 'string') return [];
      const { source, ...config } = value;
      const name = CHANNEL_NAMES[channel as SensorChannel];
      return [row(vehicle, { id: `mapping:${name}`, type, name, parameter: source, config })];
    });
    // A long-haul tractor carries a second tank, which a mapping can only
    // name as a value in litres; the fuel module sums it with the first.
    if ((vehicle.fuelTankVolume ?? 0) >= 400) {
      list.push(
        row(vehicle, {
          id: 'mapping:tank_right',
          type: 'analog',
          name: 'tank_right',
          index: 2,
          parameter: 'lls.2',
          unit: 'L',
          config: { mode: 'measurement' },
        })
      );
    }
    lists.set(vehicle.id, list);
  }
  return list;
}

import { fixtureUuid } from '../../fixtureUuid';
