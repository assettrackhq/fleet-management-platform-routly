import type { TFunction } from 'i18next';
import { type RecordColumn, recordHref } from '@/components/records';
import { Badge, Checkbox } from '@/components/ui';
import { formatTimeAgo } from '@/lib/formatters';
import type { UnitRow } from '../panel/types';
import { UnitIcon } from '../panel/UnitIcon';
import { driverOf } from './unitFields';

export const UNITS_TABLE_ID = 'vehicles';

export interface UnitSelection {
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  /** Selects every row shown, or clears them when all already are. */
  toggleAll: () => void;
  all: boolean;
  some: boolean;
}

const dash = (value: string | null | undefined) => value || '—';

export function buildUnitColumns(
  t: TFunction,
  selection: UnitSelection,
  now: Date
): RecordColumn<UnitRow>[] {
  return [
    {
      key: 'select',
      header: (
        <Checkbox
          touchTarget
          checked={selection.all}
          indeterminate={!selection.all && selection.some}
          onChange={selection.toggleAll}
          aria-label={t('unitProps.bulk.selectAll')}
        />
      ),
      width: '2.75rem',
      render: (row) => (
        // The cell is a row click too: stop it here, or ticking a box opens the panel.
        // biome-ignore lint/a11y/noStaticElementInteractions: only swallows the row's click
        // biome-ignore lint/a11y/useKeyWithClickEvents: the checkbox inside takes the keys
        <span className="flex min-h-11 items-center" onClick={(event) => event.stopPropagation()}>
          <Checkbox
            touchTarget
            checked={selection.has(row.id)}
            onChange={() => selection.toggle(row.id)}
            aria-label={t('unitProps.bulk.selectRow', { name: row.name })}
          />
        </span>
      ),
    },
    {
      key: 'name',
      header: t('unitProps.columns.name'),
      sortable: true,
      href: (row) => recordHref('vehicle', row.id),
      render: (row) => (
        <span className="flex items-center gap-2">
          <UnitIcon
            icon={row.icon}
            assetClass={row.assetClass}
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="truncate font-medium text-foreground">{row.name}</span>
        </span>
      ),
    },
    {
      key: 'plateNumber',
      header: t('unitProps.columns.plate'),
      sortable: true,
      render: (row) => row.plateNumber,
    },
    {
      key: 'group',
      header: t('unitProps.columns.group'),
      sortable: true,
      render: (row) => dash(row.group?.name),
    },
    {
      key: 'deviceType',
      header: t('unitProps.columns.deviceType'),
      sortable: true,
      render: (row) => dash(row.deviceType ?? null),
    },
    {
      key: 'ident',
      header: t('unitProps.columns.imei'),
      sortable: true,
      render: (row) => <span className="font-mono text-xs">{dash(row.ident)}</span>,
    },
    {
      key: 'assetClass',
      header: t('unitProps.columns.assetClass'),
      sortable: true,
      render: (row) =>
        row.assetClass === 'UNPOWERED'
          ? t('unitProps.fields.unpowered')
          : t('unitProps.fields.powered'),
    },
    {
      key: 'driver',
      header: t('unitProps.columns.driver'),
      sortable: true,
      render: (row) => dash(driverOf(row)),
    },
    {
      key: 'sensors',
      header: t('unitProps.columns.sensors'),
      sortable: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.sensorCount ?? 0}</span>,
    },
    {
      key: 'lastMessage',
      header: t('unitProps.columns.lastMessage'),
      sortable: true,
      render: (row) =>
        dash(row.lastPosition ? formatTimeAgo(row.lastPosition.timestamp, now) : null),
    },
    {
      key: 'isActive',
      header: t('unitProps.columns.active'),
      sortable: true,
      render: (row) =>
        row.isActive ? (
          <Badge className="bg-success/12 text-success">{t('unitProps.filters.active')}</Badge>
        ) : (
          <Badge variant="outline">{t('unitProps.filters.inactive')}</Badge>
        ),
    },
  ];
}
