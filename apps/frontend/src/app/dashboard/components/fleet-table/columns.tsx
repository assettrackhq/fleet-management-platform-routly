import type { TFunction } from 'i18next';
import type { SensorChannel } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { sensorLabel } from '@/lib/sensorLabels';
import { TruckIcon } from '../Icons';
import { StateChips } from '../StateChips';
import {
  CoordsCell,
  DriverCell,
  DrivingSinceCell,
  LastEventCell,
  LastSeenCell,
  PlaceCell,
  SensorCell,
  SpeedCell,
} from './cells';
import { type FleetColumn, type FleetRow, rowSpeed } from './types';

/**
 * The table's columns, in bands the chooser groups by: who the vehicle is,
 * where it is right now, what its sensors say, who is driving, what just
 * happened, and what it did today.
 *
 * There is no period band any more. On a live screen a period does not belong
 * — the reader wants the latest state of each unit — and the two remaining
 * aggregates are for today so far, which is what the endpoints answer when no
 * range is given. The week-long numbers belong to reports and the vehicle
 * page.
 *
 * The live band is built from whatever the fleet reports rather than declared
 * up front — a column of dashes for a sensor nobody carries is worse than no
 * column, and the set genuinely differs between one operator and the next.
 */
export function buildColumns(t: TFunction, sensors: SensorChannel[]): FleetColumn[] {
  const identity: FleetColumn[] = [
    {
      key: 'name',
      sortField: 'name',
      label: t('common.vehicle'),
      group: 'identity',
      align: 'left',
      // The table renders the cell as the row's link (see `useUnitColumns`).
      render: (row) => (
        <span className="flex items-center gap-2">
          <TruckIcon className="h-5 w-5 text-muted-foreground" />
          <span className="font-medium text-foreground">{row.name}</span>
        </span>
      ),
    },
    {
      key: 'status',
      sortField: 'status',
      label: t('common.status'),
      group: 'identity',
      align: 'left',
      // The configured states, not the four fixed statuses; the status chip
      // stays as the fallback until the live snapshot reaches the row.
      render: (row) => (
        <StateChips live={row.live} status={row.status} assetClass={row.assetClass} />
      ),
    },
  ];

  const location: FleetColumn[] = [
    {
      key: 'place',
      mobile: 'primary',
      label: t('fleet.location'),
      group: 'location',
      align: 'left',
      render: (row) => <PlaceCell place={row.live?.place} />,
    },
    {
      key: 'coordinates',
      mobile: 'hidden',
      label: t('fleet.coordinates'),
      group: 'location',
      align: 'left',
      render: (row) => (
        <CoordsCell
          lat={row.live?.position?.lat ?? row.lat}
          lon={row.live?.position?.lon ?? row.lng}
        />
      ),
    },
    {
      key: 'lastSeen',
      mobile: 'primary',
      sortField: 'lastSeen',
      label: t('fleet.lastSeen'),
      group: 'location',
      align: 'left',
      render: (row) => <LastSeenCell timestamp={row.live?.lastSeen ?? row.lastSeen} />,
    },
    {
      key: 'speed',
      mobile: 'primary',
      sortField: 'speed',
      label: t('fleet.sensors.speed'),
      group: 'location',
      align: 'right',
      render: (row) => <SpeedCell speed={rowSpeed(row)} />,
    },
  ];

  // Speed is the one channel with a column of its own, beside the place and the
  // coordinates: on a live screen "is it moving" is part of where it is. Left
  // in the sensor band as well, it was a second column under the same header —
  // `speed` is `alwaysPresent` in the API's channel list, so every fleet
  // reports it — and the two were filled from different endpoints.
  //
  // No ordering on a channel either: the list endpoint sorts by a closed set
  // of keys, and these are whatever the fleet reports. A header that looked
  // sortable only dropped the table back to name order.
  const live: FleetColumn[] = sensors
    .filter((channel) => channel.key !== 'speed')
    .map((channel) => ({
      key: `sensor-${channel.key}`,
      label: sensorLabel(t, channel.key),
      group: 'sensors' as const,
      align: 'right' as const,
      render: (row) => <SensorCell channel={channel} value={row.live?.sensors[channel.key]} />,
    }));

  // Who is driving, and since when. The live poll refreshes both, so a key
  // card shows up here within one live update even though the list underneath
  // is cached longer.
  //
  // Which is also why the snapshot wins outright rather than through `??`: the
  // list row is a cached ten seconds behind, so when a stint ends the snapshot
  // answers null first and `??` would fall straight back to the driver who
  // just signed off — still shown, still counting. A unit the live poll
  // filtered out has no snapshot row at all, and that one does fall back.
  const currentDriverOf = (row: FleetRow) =>
    row.live ? row.live.currentDriver : row.currentDriver;

  const driver: FleetColumn[] = [
    {
      key: 'driver',
      mobile: 'meta',
      sortField: 'driver',
      label: t('common.driver'),
      group: 'driver',
      align: 'left',
      render: (row) => <DriverCell current={currentDriverOf(row)} />,
    },
    {
      key: 'driverSince',
      mobile: 'hidden',
      sortField: 'driverSince',
      label: t('fleet.drivingSince'),
      group: 'driver',
      align: 'left',
      render: (row) => <DrivingSinceCell current={currentDriverOf(row)} />,
    },
  ];

  const events: FleetColumn[] = [
    {
      key: 'lastEvent',
      mobile: 'hidden',
      label: t('fleet.lastEvent'),
      group: 'events',
      align: 'left',
      render: (row) => <LastEventCell event={row.live?.lastEvent} />,
    },
  ];

  const today: FleetColumn[] = [
    {
      key: 'trips',
      mobile: 'hidden',
      sortField: 'trips',
      label: t('eco.trips'),
      group: 'today',
      align: 'right',
      render: (row) => <span className="text-foreground tabular-nums">{row.trips || 0}</span>,
    },
    {
      key: 'distance',
      mobile: 'hidden',
      sortField: 'distance',
      label: t('common.distance'),
      group: 'today',
      align: 'right',
      render: (row) => (
        <span className="text-foreground tabular-nums">
          {formatNumber(row.distance || 0)} {t('format.units.km')}
        </span>
      ),
    },
  ];

  return [...identity, ...location, ...live, ...driver, ...events, ...today];
}
