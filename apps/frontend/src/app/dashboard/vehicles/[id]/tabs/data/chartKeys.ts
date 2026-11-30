import type { TFunction } from 'i18next';
import type { VehicleState } from '@/lib/api';
import { sensorLabel } from '@/lib/sensorLabels';

export interface ChartKey {
  /** What `/series` is asked for: a channel key or a raw parameter name. */
  value: string;
  label: string;
}

/**
 * What can be charted: the channels by their names, and — where the reader may
 * see raw parameters (spec V10) — the parameters themselves, the sources of the
 * mapped sensors among them. `/series` refuses a raw parameter below MANAGER,
 * so offering one to a USER would chart a 403.
 *
 * A mapped sensor is not offered under its own name either, because the series
 * is of what storage holds: the parameter as the device sent it, before the
 * mapping's scale, calibration or bit mask. Named after the parameter, the line
 * says what it is; named «Fuel level» it would read 3 200 next to a sensor
 * table saying 48 L. Channels are normalised at ingest, so they chart as they
 * read. Text readings have no line to draw and are left out.
 */
export function chartKeys(
  state: VehicleState | undefined,
  t: TFunction,
  canSeeRaw: boolean
): ChartKey[] {
  if (!state) return [];
  const keys = new Map<string, string>();
  for (const sensor of state.sensors) {
    if (sensor.kind !== 'channel' || typeof sensor.value === 'string') continue;
    keys.set(sensor.key, sensorLabel(t, sensor.key));
  }
  if (!canSeeRaw) return [...keys].map(([value, label]) => ({ value, label }));

  const params = new Set<string>();
  for (const sensor of state.sensors) {
    if (sensor.kind === 'mapped' && sensor.source && typeof sensor.value !== 'string') {
      params.add(sensor.source);
    }
  }
  for (const key of Object.keys(state.raw?.params ?? {})) params.add(key);
  for (const param of [...params].sort()) if (!keys.has(param)) keys.set(param, param);
  return [...keys].map(([value, label]) => ({ value, label }));
}
