import type { ReactNode } from 'react';
import type { RecordColumn } from '@/components/records';
import type { LiveVehicle } from '@/lib/api';
import type { VehicleRow } from '@/lib/transformers';

/**
 * A row of the fleet table: what the vehicle did today, plus what it is
 * doing right now. The two come from different endpoints — one aggregates,
 * one snapshots — and are joined by id here rather than merged on the server,
 * so a slow live poll never holds up the table.
 */
export interface FleetRow extends VehicleRow {
  live?: LiveVehicle;
}

/**
 * Server ordering. The list endpoint owns it — a paged list sorted on the
 * client is a reshuffled page, not an ordering.
 */
export type SortField =
  | 'name'
  | 'status'
  | 'lastSeen'
  | 'speed'
  | 'trips'
  | 'distance'
  | 'driver'
  | 'driverSince';

type SortDirection = 'asc' | 'desc';

export interface SortState {
  field: SortField;
  direction: SortDirection;
}

/** The chooser band a column belongs to. */
export type FleetColumnGroup = 'identity' | 'location' | 'sensors' | 'driver' | 'events' | 'today';

export interface FleetColumn {
  /** Stable identity for React; not every column is sortable. */
  key: string;
  /** Already localised — the column set is built inside a component. */
  label: string;
  align: 'left' | 'right';
  group: FleetColumnGroup;
  /** Absent for columns with no meaningful order, such as the last event. */
  sortField?: SortField;
  render: (row: FleetRow) => ReactNode;
  /** What the column is on a phone's card; see `RecordColumn.mobile`. */
  mobile?: RecordColumn<FleetRow>['mobile'];
}

/**
 * The freshest speed a row has.
 *
 * The live snapshot is fifteen seconds old; the speed on the paginated list
 * row is the last position that endpoint carried, which is a cached minute
 * behind. The map reads the snapshot, so a column reading the list showed a
 * different figure for the same vehicle on the same screen. One accessor, so
 * the column and the order it sorts by are also the same figure.
 */
export function rowSpeed(row: FleetRow): number | null {
  const live = row.live?.sensors.speed;
  if (typeof live === 'number') return live;
  return row.speed ?? null;
}
