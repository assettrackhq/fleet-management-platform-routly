import { RoutlyApiError } from '@routly/sdk';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useDeviceTypes, useSaveDevice, useVehicleDevice } from '@/hooks';
import type { Device, DeviceInput, DeviceType } from '@/lib/api';
import type { DeviceSaved } from '@/lib/api/devices';
import { SectionShell } from '../../PropertySection';
import type { UnitRecord } from '../../types';
import { DeviceForm } from './DeviceForm';
import { type DeviceFormValues, deviceFormValues, toDeviceInput } from './formValues';

/** Puts the server's per-field refusals on the fields; true when there were any. */
function showFieldErrors(
  error: unknown,
  setError: (name: never, error: { message: string }) => void
): boolean {
  if (!(error instanceof RoutlyApiError)) return false;
  const errors = (error.problem as { errors?: { field: string; message: string }[] }).errors;
  for (const entry of errors ?? []) setError(entry.field as never, { message: entry.message });
  return Boolean(errors?.length);
}

interface EditorProps {
  device: Device;
  types: DeviceType[];
  save: (body: DeviceInput) => Promise<DeviceSaved>;
  diagnostics: DeviceSaved | null;
}

function DeviceEditor({ device, types, save, diagnostics }: EditorProps) {
  const { t } = useTranslation();
  const form = useForm<DeviceFormValues>({
    values: deviceFormValues(device),
    resetOptions: { keepDirtyValues: false },
  });

  const send = async (body: DeviceInput) => {
    try {
      await save(body);
      toast.success(t('unitProps.section.saved'));
    } catch (error) {
      if (showFieldErrors(error, form.setError)) return;
      toast.error(t('unitProps.section.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <SectionShell
      id="device"
      title={t('unitProps.sections.device')}
      adminOnly
      dirty={form.formState.isDirty}
    >
      <DeviceForm
        form={form}
        device={device}
        types={types}
        diagnostics={diagnostics}
        onSubmit={(values, defs) => send(toDeviceInput(values, form.formState.dirtyFields, defs))}
        onRemoveSecret={(key) => send({ secrets: { [key]: null } })}
      />
    </SectionShell>
  );
}

/**
 * The tracker in the unit, for an admin (#109): its type from the catalogue,
 * identifiers, and the properties that type defines, each validated by the
 * server against the type. Secrets are written here and never shown back.
 */
interface DeviceSectionProps {
  vehicle: UnitRecord;
}

export function DeviceSection({ vehicle }: DeviceSectionProps) {
  const { t } = useTranslation();
  const { data: device, isLoading } = useVehicleDevice(vehicle.id);
  // The form is drawn once the catalogue is here: a type select filled in
  // before its options exist shows "No type" and stays that way.
  const { data: types } = useDeviceTypes();
  const { mutateAsync, isPending } = useSaveDevice(vehicle.id);
  const [diagnostics, setDiagnostics] = useState<{
    vehicleId: string;
    device: DeviceSaved | null;
  }>({ vehicleId: vehicle.id, device: null });
  const saved = diagnostics.vehicleId === vehicle.id ? diagnostics.device : null;
  const save = async (id: string | undefined, body: DeviceInput) => {
    const saved = await mutateAsync({ id, body });
    setDiagnostics({ vehicleId: vehicle.id, device: saved });
    return saved;
  };

  if (device && types) {
    return (
      <DeviceEditor
        device={device}
        types={types}
        save={(body) => save(device.id, body)}
        diagnostics={saved}
      />
    );
  }

  return (
    <SectionShell id="device" title={t('unitProps.sections.device')} adminOnly>
      {!isLoading && !device && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">{t('unitProps.device.none')}</p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={isPending}
            onClick={() =>
              save(undefined, {}).catch(() => toast.error(t('unitProps.section.failed')))
            }
          >
            {t('unitProps.device.register')}
          </Button>
        </div>
      )}
    </SectionShell>
  );
}
