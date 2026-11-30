import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, DeleteConfirmModal } from '@/components/ui';
import {
  useDeviceTypes,
  useRole,
  useUnitSensorMutations,
  useUnitSensors,
  useVehicleDevice,
  useVehicleState,
} from '@/hooks';
import type { UnitSensor } from '@/lib/api';
import { SectionShell } from '../../PropertySection';
import type { UnitRecord } from '../../types';
import { ApplyTemplate } from './ApplyTemplate';
import { BackToMapping } from './BackToMapping';
import { SensorEditor } from './SensorEditor';
import { SensorList } from './SensorList';
import { blankSensor, fromSensor, type SensorFormValues, toSensorInput } from './sensorForm';

type Editing = { sensor?: UnitSensor; initial: SensorFormValues } | null;

/** What each sensor reads now: the unit's live state, its last position for the channels. */
function useCurrentValues(vehicle: UnitRecord): Map<string, unknown> {
  const { data: state } = useVehicleState(vehicle.id);
  return useMemo(() => {
    const values = new Map<string, unknown>();
    const position = vehicle.lastPosition as Record<string, unknown> | null | undefined;
    for (const key of ['speed', 'fuelLevel', 'ignition', 'mileage']) {
      if (position?.[key] !== undefined) values.set(key, position[key]);
    }
    for (const sensor of state?.sensors ?? []) values.set(sensor.key, sensor.value);
    return values;
  }, [state, vehicle.lastPosition]);
}

/**
 * The unit's sensors (#110): a fixed type each, read by type everywhere —
 * ignition for trips, fuel level for fuel, the driver key — with the
 * calculation table on the sensor rather than in a tab of its own.
 * Managers add, edit and remove; everyone sees what each reads now.
 */
export function SensorsSection({ vehicle }: { vehicle: UnitRecord }) {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const canEdit = isAtLeast('MANAGER');
  const { data, isLoading } = useUnitSensors(vehicle.id);
  const { create, update, remove, applyTemplate, reset } = useUnitSensorMutations(vehicle.id);
  const { data: device } = useVehicleDevice(vehicle.id);
  const { data: types } = useDeviceTypes();
  const values = useCurrentValues(vehicle);
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<UnitSensor | null>(null);

  const sensors = data?.data ?? [];
  const ownList = data?.source === 'unit';
  const deviceType = types?.find((type) => type.id === device?.deviceTypeId);
  const hints = (deviceType?.parameterHints ?? []).map((hint) => hint.name);

  const save = async (form: SensorFormValues) => {
    try {
      const { type: _type, ...patch } = toSensorInput(form);
      if (editing?.sensor) await update.mutateAsync({ id: editing.sensor.id, body: patch });
      else await create.mutateAsync(toSensorInput(form));
      setEditing(null);
      toast.success(t('unitSensors.saved'));
    } catch (error) {
      toast.error(t('unitSensors.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing.id);
      toast.success(t('unitSensors.removed'));
    } catch (error) {
      toast.error(t('unitSensors.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setRemoving(null);
    }
  };

  return (
    <SectionShell id="sensors" title={t('unitProps.sections.sensors')} dirty={editing !== null}>
      {data && !data.fromSensors && (
        <p className="mb-3 text-xs text-warning">{t('unitSensors.legacy')}</p>
      )}
      {data?.fromSensors && (
        <p className="mb-3 text-xs text-muted-foreground">
          {t(`unitSensors.source.${data.source}`)}
        </p>
      )}
      {!isLoading && sensors.length === 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          {t(ownList ? 'unitSensors.ownEmpty' : 'unitSensors.none')}
        </p>
      )}
      {sensors.length > 0 && (
        <SensorList
          sensors={sensors}
          values={values}
          canEdit={canEdit && data?.fromSensors !== false}
          editingId={editing?.sensor?.id ?? null}
          onEdit={(sensor) => setEditing({ sensor, initial: fromSensor(sensor) })}
          onRemove={setRemoving}
        />
      )}
      {editing ? (
        <div className="mt-3">
          <SensorEditor
            key={editing.sensor?.id ?? 'new'}
            vehicleId={vehicle.id}
            sensor={editing.sensor}
            initial={editing.initial}
            others={sensors}
            hints={hints}
            busy={create.isPending || update.isPending}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : (
        canEdit && (
          <div className="flex flex-wrap gap-2">
            {data?.fromSensors !== false && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 min-h-11"
                onClick={() =>
                  setEditing({
                    initial: blankSensor(
                      'analog',
                      sensors.map((s) => s.name)
                    ),
                  })
                }
              >
                <Plus className="size-4" />
                {t('unitSensors.add')}
              </Button>
            )}
            {deviceType && deviceType.sensorTemplate.length > 0 && (
              <ApplyTemplate
                deviceType={deviceType}
                current={sensors.length}
                busy={applyTemplate.isPending}
                onApply={(id) => applyTemplate.mutateAsync(id)}
              />
            )}
            {ownList && (
              <BackToMapping
                current={sensors.length}
                busy={reset.isPending}
                onReset={() => reset.mutateAsync()}
              />
            )}
          </div>
        )
      )}
      <DeleteConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={confirmRemove}
        title={t('unitSensors.remove')}
        message={t('unitSensors.removeLabel', { name: removing?.name ?? '' })}
        isLoading={remove.isPending}
      />
    </SectionShell>
  );
}
