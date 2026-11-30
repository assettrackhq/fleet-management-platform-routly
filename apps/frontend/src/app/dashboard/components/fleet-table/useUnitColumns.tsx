import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { type RecordColumn, type RecordGroup, recordHref } from '@/components/records';
import { buildColumns } from './columns';
import type { FleetRow } from './types';

/**
 * The units table described to the shared record table: the bands its headers
 * group under, and each column with the row link that opens the vehicle's full
 * page carrying the list it was opened from.
 *
 * The live sensor band is built from whatever the fleet reports, so the set
 * changes with the fleet rather than with the code; see `buildColumns`.
 */
export function useUnitColumns(
  t: TFunction,
  sensors: Parameters<typeof buildColumns>[1],
  listKey: string
): { columns: RecordColumn<FleetRow>[]; groups: RecordGroup[] } {
  const groups: RecordGroup[] = useMemo(
    () => [
      { id: 'identity', label: t('fleet.groups.identity') },
      { id: 'location', label: t('fleet.groups.location') },
      { id: 'sensors', label: t('fleet.groups.sensors') },
      { id: 'driver', label: t('fleet.groups.driver') },
      { id: 'events', label: t('fleet.groups.events') },
      { id: 'today', label: t('fleet.groups.today') },
    ],
    [t]
  );

  const columns: RecordColumn<FleetRow>[] = useMemo(
    () =>
      buildColumns(t, sensors).map((column) => ({
        key: column.key,
        header: column.label,
        group: column.group,
        align: column.align,
        sortable: column.sortField !== undefined,
        render: column.render,
        mobile: column.mobile,
        href: (row) =>
          column.key === 'name' ? recordHref('vehicle', row.id, { list: listKey }) : undefined,
      })),
    [t, sensors, listKey]
  );

  return { columns, groups };
}
