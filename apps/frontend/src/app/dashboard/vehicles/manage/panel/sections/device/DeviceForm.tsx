import { expectsImei, isValidImei, TelemetryProviders } from '@routly/shared';
import { FormProvider, type UseFormReturn, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { SELECT_CONTROL } from '@/components/ui';
import type { Device, DevicePropertyDef, DeviceType } from '@/lib/api';
import type { DeviceSaved } from '@/lib/api/devices';
import { SectionActions } from '../../PropertySection';
import { PropertyField, SecretField, TextSlot } from './DeviceFields';
import { type DeviceFormValues, PASSWORD_KEY, propertyValues } from './formValues';
import { IdentWarnings } from './IdentWarnings';

interface DeviceFormProps {
  form: UseFormReturn<DeviceFormValues>;
  device: Device;
  types: DeviceType[];
  onSubmit: (values: DeviceFormValues, defs: DevicePropertyDef[]) => Promise<void>;
  onRemoveSecret: (key: string) => Promise<void>;
  diagnostics: DeviceSaved | null;
}

export function DeviceForm({
  form,
  device,
  types,
  onSubmit,
  onRemoveSecret,
  diagnostics,
}: DeviceFormProps) {
  const { t } = useTranslation();
  const typeId = useWatch({ control: form.control, name: 'deviceTypeId' });
  const ident = useWatch({ control: form.control, name: 'ident' });
  const typeChanged = typeId !== (device.deviceTypeId ?? '');
  const type = types.find((entry) => entry.id === typeId);
  const defs = type?.propertySchema ?? [];
  const isSet = (key: string) => !typeChanged && device.secrets.some((s) => s.key === key);
  const secretDefs = defs.filter((def) => def.type === 'secret' && def.key !== PASSWORD_KEY);
  const { isDirty, isSubmitting } = form.formState;
  const sameIdentity =
    diagnostics &&
    diagnostics.ident === (ident.trim() || null) &&
    diagnostics.deviceTypeId === (typeId || null);
  const liveFormatWarning = expectsImei(type) && !isValidImei(ident.trim());
  const shown = sameIdentity
    ? diagnostics.warnings.filter((entry) => !liveFormatWarning || entry.code !== 'IDENT_FORMAT')
    : [];

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit((values) => onSubmit(values, defs))} noValidate>
        <div className="grid gap-3 @lg:grid-cols-2">
          <div className="min-w-0 @lg:col-span-2">
            <label htmlFor="device-type" className="mb-1 block text-xs text-muted-foreground">
              {t('unitProps.fields.deviceType')}
            </label>
            <select
              id="device-type"
              className={SELECT_CONTROL}
              {...form.register('deviceTypeId', {
                // A new type starts from its own defaults; nothing carries over.
                onChange: (event) => {
                  const next = types.find((entry) => entry.id === event.target.value);
                  form.setValue('properties', propertyValues(next?.propertySchema ?? [], {}));
                },
              })}
            >
              <option value="">{t('unitProps.device.noType')}</option>
              {types.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.vendor} {entry.model}
                </option>
              ))}
            </select>
            {typeChanged && (
              <p className="mt-1 text-xs text-warning">{t('unitProps.device.typeChangeHint')}</p>
            )}
          </div>
          <TextSlot
            name="ident"
            label={t('unitProps.fields.imei')}
            mono
            warning={liveFormatWarning ? t('unitProps.device.warnings.IDENT_FORMAT') : undefined}
          />
          <TextSlot name="phone" label={t('unitProps.fields.simPhone')} />
          <div className="min-w-0">
            <label htmlFor="device-provider" className="mb-1 block text-xs text-muted-foreground">
              {t('unitProps.fields.provider')}
            </label>
            <select id="device-provider" className={SELECT_CONTROL} {...form.register('provider')}>
              <option value="">{t('common.none')}</option>
              {Object.values(TelemetryProviders).map((provider) => (
                <option key={provider} value={provider}>
                  {provider}
                </option>
              ))}
            </select>
          </div>
          <TextSlot name="providerDeviceId" label={t('unitProps.fields.providerDeviceId')} mono />
          <TextSlot name="installedAt" type="date" label={t('unitProps.fields.installedOn')} />
          <SecretField
            secretKey={PASSWORD_KEY}
            label={t('unitProps.fields.password')}
            isSet={device.secrets.some((s) => s.key === PASSWORD_KEY)}
            onRemove={() => onRemoveSecret(PASSWORD_KEY)}
          />
        </div>

        <h4 className="mt-5 mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t('unitProps.device.properties')}
        </h4>
        {defs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {type ? t('unitProps.device.noProperties') : t('unitProps.device.chooseType')}
          </p>
        ) : (
          <div className="grid gap-3 @lg:grid-cols-2">
            {defs
              .filter((def) => def.type !== 'secret')
              .map((def) => (
                <PropertyField key={`${typeId}-${def.key}`} def={def} />
              ))}
            {secretDefs.map((def) => (
              <SecretField
                key={`${typeId}-${def.key}`}
                secretKey={def.key}
                label={def.label}
                isSet={isSet(def.key)}
                onRemove={() => onRemoveSecret(def.key)}
              />
            ))}
          </div>
        )}
        {isDirty && <SectionActions onCancel={() => form.reset()} busy={isSubmitting} />}
      </form>
      <IdentWarnings warnings={shown} />
    </FormProvider>
  );
}
