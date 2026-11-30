import { useQueryClient } from '@tanstack/react-query';
import { Download, Power, PowerOff, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { flattenGroups } from '@/app/dashboard/components/groupOptions';
import { Button, SELECT_CONTROL } from '@/components/ui';
import { useGroupsTree } from '@/hooks';
import { vehicleKeys } from '@/hooks/useVehicles';
import { updateVehicle, type VehicleInput } from '@/lib/api';
import { csvText } from '@/lib/csv';
import { downloadBlobFile } from '@/lib/download';
import type { UnitRow } from '../panel/types';
import { driverOf } from './unitFields';

interface BulkActionsProps {
  selected: UnitRow[];
  onClear: () => void;
}

function exportUnits(rows: UnitRow[]) {
  const text = csvText(
    [
      'id',
      'name',
      'plate',
      'group',
      'device_type',
      'imei',
      'asset_class',
      'driver',
      'sensors',
      'last_message',
      'active',
      'ownership_status',
      'emission_standard',
      'gross_weight_kg',
      'length_mm',
      'width_mm',
      'height_mm',
    ],
    rows.map((row) => [
      row.id,
      row.name,
      row.plateNumber,
      row.group?.name,
      row.deviceType ?? null,
      row.ident,
      row.assetClass ?? 'POWERED',
      driverOf(row),
      row.sensorCount ?? 0,
      row.lastPosition?.timestamp,
      row.isActive,
      row.ownershipStatus,
      row.emissionStandard,
      row.grossWeightKg,
      row.lengthMm,
      row.widthMm,
      row.heightMm,
    ])
  );
  downloadBlobFile(new Blob([text], { type: 'text/csv;charset=utf-8' }), 'units.csv');
}

/**
 * What the ticked rows can have done to them at once: a group, active or
 * not, and a CSV of them. Each unit is its own PATCH, so each change is
 * audited on that unit's timeline like a save in its panel.
 */
export function BulkActions({ selected, onClear }: BulkActionsProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: tree } = useGroupsTree();
  const [busy, setBusy] = useState(false);

  const apply = async (data: Partial<VehicleInput>) => {
    setBusy(true);
    const results = await Promise.allSettled(selected.map((row) => updateVehicle(row.id, data)));
    setBusy(false);
    await queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
    const failed = results.filter((result) => result.status === 'rejected').length;
    const done = results.length - failed;
    if (done > 0) toast.success(t('unitProps.bulk.done', { count: done }));
    if (failed > 0) toast.error(t('unitProps.bulk.failed', { count: failed }));
    if (failed === 0) onClear();
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border bg-secondary/50 px-3 py-2">
      <span className="text-sm font-medium text-foreground tabular-nums">
        {t('unitProps.bulk.selected', { count: selected.length })}
      </span>
      <select
        className={`${SELECT_CONTROL} w-auto`}
        value=""
        disabled={busy}
        aria-label={t('unitProps.bulk.moveToGroup')}
        onChange={(event) => {
          const value = event.target.value;
          if (value) void apply({ groupId: value === 'none' ? null : value });
        }}
      >
        <option value="">{t('unitProps.bulk.moveToGroup')}</option>
        <option value="none">{t('unitProps.bulk.noGroup')}</option>
        {flattenGroups(tree?.tree ?? []).map((group) => (
          <option key={group.value} value={group.value}>
            {group.label}
          </option>
        ))}
      </select>
      <Button variant="outline" disabled={busy} onClick={() => void apply({ isActive: true })}>
        <Power className="size-4" />
        {t('unitProps.bulk.activate')}
      </Button>
      <Button variant="outline" disabled={busy} onClick={() => void apply({ isActive: false })}>
        <PowerOff className="size-4" />
        {t('unitProps.bulk.deactivate')}
      </Button>
      <Button variant="outline" onClick={() => exportUnits(selected)}>
        <Download className="size-4" />
        {t('unitProps.bulk.export')}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="ml-auto"
        onClick={onClear}
        aria-label={t('unitProps.bulk.clear')}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
