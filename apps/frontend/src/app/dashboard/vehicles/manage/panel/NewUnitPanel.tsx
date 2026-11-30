import { zodResolver } from '@hookform/resolvers/zod';
import { RoutlyApiError } from '@routly/sdk';
import { SidePanel } from '@routly/ui';
import { Loader2, X } from 'lucide-react';
import { useId } from 'react';
import { FormProvider, type Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { type VehicleFormData, vehicleFormSchema } from '@/components/vehicles/validation';
import { useCreateVehicle } from '@/hooks';
import { useCustomFields } from '@/hooks/useCustomFields';
import type { VehicleResponse } from '@/lib/api';
import { InputField, SelectField } from './fields';
import { CustomFieldControls } from './sections/customFields/Controls';

const schema = vehicleFormSchema.pick({
  name: true,
  plateNumber: true,
  assetClass: true,
  customFields: true,
});

interface NewUnitPanelProps {
  onClose: () => void;
  /** The unit exists: open its properties to fill in the rest. */
  onCreated: (id: string) => void;
  className?: string;
}

/**
 * A new unit asks for what the API requires and what decides its statuses —
 * name, plate, asset class — and then opens as an ordinary record, where every
 * other section is filled in and saved like any edit.
 */
export function NewUnitPanel({ onClose, onCreated, className }: NewUnitPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const create = useCreateVehicle();
  const { data: definitions } = useCustomFields();
  const form = useForm<VehicleFormData>({
    resolver: zodResolver(schema) as unknown as Resolver<VehicleFormData>,
    defaultValues: { name: '', plateNumber: '', assetClass: 'POWERED', customFields: {} },
  });

  const submit = form.handleSubmit(async ({ name, plateNumber, assetClass, customFields }) => {
    try {
      const vehicle = (await create.mutateAsync({
        name,
        plateNumber,
        assetClass,
        customFields,
      })) as VehicleResponse;
      toast.success(t('vehicles.created'));
      onCreated(vehicle.id);
    } catch (error) {
      if (error instanceof RoutlyApiError) {
        const errors = (error.problem as { errors?: { field: string; message: string }[] }).errors;
        if (errors?.length) {
          for (const entry of errors)
            form.setError(entry.field as never, { message: entry.message });
          return;
        }
      }
      toast.error(t('unitProps.createFailed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  });

  return (
    <SidePanel labelledBy={titleId} onClose={onClose} className={className}>
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 id={titleId} className="text-base font-semibold text-foreground">
          {t('unitProps.newUnit')}
        </h2>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('records.closePanel')}>
          <X className="size-4" />
        </Button>
      </header>
      <FormProvider {...form}>
        <form onSubmit={submit} noValidate className="grid gap-3 px-5 py-4">
          <InputField name="name" label={t('unitProps.fields.name')} required />
          <InputField name="plateNumber" label={t('unitProps.fields.plate')} required />
          <SelectField
            name="assetClass"
            label={t('unitProps.fields.assetClass')}
            required
            options={[
              { value: 'POWERED', label: t('unitProps.fields.powered') },
              { value: 'UNPOWERED', label: t('unitProps.fields.unpowered') },
            ]}
          />
          <CustomFieldControls definitions={definitions ?? []} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('unitProps.section.cancel')}
            </Button>
            <Button type="submit" disabled={create.isPending || !definitions}>
              {create.isPending && <Loader2 className="size-4 animate-spin" />}
              {t('unitProps.newUnit')}
            </Button>
          </div>
        </form>
      </FormProvider>
    </SidePanel>
  );
}
