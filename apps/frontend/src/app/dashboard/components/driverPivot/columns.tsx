import { Link } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { type RecordColumn, recordHref } from '@/components/records';
import { StateChip } from '../StateChips';
import { StatusBadge } from '../StatusBadge';
import { DrivingSince } from './DrivingSince';
import { LicenceExpiry } from './LicenceExpiry';
import type { DriverRow } from './types';

const blank = <span className="text-sm text-muted-foreground">—</span>;

/**
 * The drivers list, column by column.
 *
 * Built rather than declared because every label is a translation and "since"
 * is relative to a clock the component owns — the same reason the units table
 * builds its own. Only name and since order the list: the rest are either
 * free text or a snapshot that reorders itself every few seconds.
 */
export function buildDriverColumns(t: TFunction, now: number): RecordColumn<DriverRow>[] {
  return [
    {
      key: 'name',
      header: t('common.driver'),
      sortable: true,
      render: (row) => <span className="font-medium text-foreground">{row.name}</span>,
      href: (row) => recordHref('driver', row.id),
    },
    {
      key: 'vehicle',
      mobile: 'primary',
      header: t('fleet.currentVehicle'),
      render: (row) =>
        row.vehicleId ? (
          <Link
            to="/dashboard/vehicles/$id"
            params={{ id: row.vehicleId }}
            onClick={(event) => event.stopPropagation()}
            className="text-foreground transition-colors hover:text-accent"
          >
            {row.vehicleName}
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">{t('fleet.notDriving')}</span>
        ),
    },
    {
      key: 'status',
      header: t('common.status'),
      // The unit's primary state, as the units table leads with. The chip
      // carries the name alone: the age beside it here is the driver's.
      render: (row) =>
        row.state ? (
          <StateChip state={row.state} />
        ) : row.status ? (
          <StatusBadge status={row.status} assetClass={row.assetClass} />
        ) : (
          blank
        ),
    },
    {
      key: 'since',
      mobile: 'hidden',
      header: t('fleet.drivingSince'),
      sortable: true,
      render: (row) => <DrivingSince row={row} now={now} />,
    },
    {
      key: 'location',
      mobile: 'primary',
      header: t('fleet.location'),
      render: (row) =>
        row.place ? <span className="text-sm text-muted-foreground">{row.place}</span> : blank,
    },
    {
      key: 'phone',
      mobile: 'meta',
      header: t('drivers.phone'),
      render: (row) =>
        row.phone ? (
          <a
            href={`tel:${row.phone}`}
            onClick={(event) => event.stopPropagation()}
            className="text-sm text-muted-foreground tabular-nums hover:text-accent"
          >
            {row.phone}
          </a>
        ) : (
          blank
        ),
    },
    {
      key: 'licenseExpiry',
      mobile: 'meta',
      header: t('drivers.licenseExpiryShort'),
      render: (row) => <LicenceExpiry expiry={row.licenseExpiry} now={now} />,
    },
  ];
}
