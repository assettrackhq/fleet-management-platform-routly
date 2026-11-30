import { useTranslation } from 'react-i18next';
import { vi } from 'vitest';
import { RecordTable } from '@/components/records';
import type { SensorChannel } from '@/lib/api';
import { buildColumns } from '../columns';
import type { FleetRow } from '../types';

const sensors: SensorChannel[] = [
  { key: 'speed', unit: 'km/h', kind: 'number', precision: 0 },
  { key: 'ignition', unit: null, kind: 'boolean', precision: 0 },
  { key: 'fuelLevel', unit: 'L', kind: 'number', precision: 1 },
];

export const vehicles: FleetRow[] = [
  {
    id: 'v1',
    name: 'Truck 021',
    status: 'moving',
    speed: 54,
    lat: -6.8,
    lng: 39.2,
    location: 'Dar es Salaam',
    fuel: 80,
    live: {
      id: 'v1',
      name: 'Truck 021',
      plateNumber: 'T-021',
      group: null,
      driver: null,
      currentDriver: null,
      assetClass: 'POWERED',
      status: 'moving',
      lastSeen: new Date().toISOString(),
      position: { lat: -6.8, lon: 39.2, course: 90 },
      place: { label: 'Stockholm depot', source: 'geofence', geofenceId: 'g1' },
      sensors: { speed: 54, ignition: true, fuelLevel: 62.4 },
      speedLimit: null,
      fuelTankVolume: null,
      lastEvent: { id: 'e1', type: 'TRIP_START', timestamp: new Date().toISOString(), data: null },
      activeStates: [],
      primaryState: null,
    },
  },
  {
    id: 'v2',
    name: 'Truck 022',
    status: 'stopped',
    speed: 0,
    lat: -6.9,
    lng: 39.3,
    location: 'Morogoro',
    fuel: 40,
  },
];

export function UnitsTable({ rows = vehicles }: { rows?: FleetRow[] }) {
  const { t } = useTranslation();
  return (
    <RecordTable
      tableId="fleet"
      columns={buildColumns(t, sensors).map((column) => ({
        key: column.key,
        header: column.label,
        group: column.group,
        align: column.align,
        sortable: column.sortField !== undefined,
        render: column.render,
        href: (row: FleetRow) =>
          column.key === 'name' ? `/dashboard/vehicles/${row.id}` : undefined,
      }))}
      groups={[]}
      rows={rows}
      rowKey={(vehicle: FleetRow) => vehicle.id}
      sort={null}
      onSortChange={vi.fn()}
      emptyTitle="Empty"
      errorTitle="Failed"
      retryLabel="Retry"
      countText=""
      paging={{ mode: 'pages', page: 1, totalPages: 1, onPageChange: vi.fn() }}
      previousLabel="Back"
      nextLabel="Next"
      showColumnsLabel="Columns"
      showAllLabel="Show all"
      moveUpLabel={(column: string) => column}
    />
  );
}
