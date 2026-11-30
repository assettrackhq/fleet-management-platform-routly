import type { TFunction } from 'i18next';
import { UserRound } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { DrivingSince } from '../components/driverPivot/DrivingSince';
import { LicenceExpiry } from '../components/driverPivot/LicenceExpiry';
import type { DriverRow } from '../components/driverPivot/types';
import { AssignmentHistory } from './AssignmentHistory';

/** Timeline and Notes over the records endpoints, the same pair a unit gets. */
export function driverTabs(t: TFunction, id: string): NonNullable<RecordDescriptor['tabs']> {
  return [
    {
      id: 'timeline',
      label: t('records.timelineTitle'),
      render: () => <RecordTimeline type="driver" id={id} />,
    },
    {
      id: 'notes',
      label: t('records.notesTitle'),
      render: () => <RecordNotes type="driver" id={id} />,
    },
  ];
}

/**
 * A driver as the panel's Home fields: how to reach them, their licence, and
 * what they drive — now, and the last few stints before it. The row the table
 * holds carries the live half; a driver off the list arrives with only the
 * roster fields, and the live ones read as dashes rather than as a guess.
 */
export function describeDriver(t: TFunction, row: DriverRow, now: number): RecordDescriptor {
  return {
    icon: <UserRound className="size-5" />,
    title: row.name,
    subtitle: row.vehicleName,
    record: { type: 'driver', id: row.id },
    tabs: driverTabs(t, row.id),
    sections: [
      {
        title: t('drivers.contact'),
        defaultOpen: true,
        fields: [
          {
            label: t('drivers.phone'),
            value: row.phone ? (
              <a href={`tel:${row.phone}`} className="text-accent hover:underline">
                {row.phone}
              </a>
            ) : undefined,
          },
          {
            label: t('drivers.email'),
            value: row.email ? (
              <a href={`mailto:${row.email}`} className="text-accent hover:underline">
                {row.email}
              </a>
            ) : undefined,
          },
        ],
      },
      {
        title: t('drivers.license'),
        defaultOpen: true,
        fields: [
          { label: t('drivers.licenseNumber'), value: row.licenseNumber },
          {
            label: t('drivers.licenseExpiryShort'),
            value: row.licenseExpiry ? (
              <LicenceExpiry expiry={row.licenseExpiry} now={now} />
            ) : undefined,
          },
        ],
      },
      {
        title: t('drivers.assignments'),
        defaultOpen: true,
        fields: [
          {
            label: t('fleet.currentVehicle'),
            value: row.vehicleId ? (
              <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicleName ?? ''} />
            ) : (
              t('fleet.notDriving')
            ),
          },
          { label: t('common.status'), value: row.status ? t(`status.${row.status}`) : undefined },
          { label: t('fleet.location'), value: row.place },
          {
            label: t('fleet.drivingSince'),
            value: row.vehicleId ? <DrivingSince row={row} now={now} withDate /> : undefined,
            wide: true,
          },
          {
            label: t('drivers.recentAssignments'),
            value: <AssignmentHistory driverId={row.id} />,
            wide: true,
          },
        ],
      },
    ],
  };
}
