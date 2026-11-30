import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DriverSelect } from '@/app/dashboard/components';
import { flattenGroups } from '@/app/dashboard/components/groupOptions';
import { Label, Switch } from '@/components/ui';
import type { VehicleFormData } from '@/components/vehicles/validation';
import { useGroupsTree } from '@/hooks';
import { Field, InputField, SelectField, TextareaField } from '../fields';
import { EditableSection } from '../PropertySection';
import type { SectionProps } from '../types';
import { UNIT_ICON_KEYS } from '../unitIcons';

function GeneralFields() {
  const { t } = useTranslation();
  const { control } = useFormContext<VehicleFormData>();
  const { data: tree } = useGroupsTree();
  const activeId = useId();

  return (
    <>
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
      <SelectField
        name="groupId"
        label={t('unitProps.fields.group')}
        emptyLabel={t('unitProps.fields.noGroup')}
        options={flattenGroups(tree?.tree ?? [])}
      />
      <Field name="driverId" label={t('unitProps.fields.driver')}>
        {() => (
          <Controller
            control={control}
            name="driverId"
            render={({ field }) => (
              <DriverSelect
                value={field.value || null}
                onChange={(id) => field.onChange(id ?? '')}
              />
            )}
          />
        )}
      </Field>
      <SelectField
        name="icon"
        label={t('unitProps.fields.icon')}
        emptyLabel={t('unitProps.fields.iconDefault')}
        options={UNIT_ICON_KEYS.map((key) => ({ value: key, label: t(`unitProps.icons.${key}`) }))}
      />
      <div className="flex min-h-11 items-center gap-3 @lg:col-span-2">
        <Controller
          control={control}
          name="isActive"
          render={({ field }) => (
            <Switch id={activeId} checked={field.value} onCheckedChange={field.onChange} />
          )}
        />
        <Label htmlFor={activeId}>{t('unitProps.fields.active')}</Label>
      </div>
      <TextareaField name="notes" label={t('unitProps.fields.notes')} />
    </>
  );
}

/** Name, plate, class, group, default driver, active, icon and notes. */
export function GeneralSection({ vehicle, save }: SectionProps) {
  const { t } = useTranslation();
  return (
    <EditableSection
      id="general"
      title={t('unitProps.sections.general')}
      onSave={save}
      values={{
        name: vehicle.name,
        plateNumber: vehicle.plateNumber,
        assetClass: vehicle.assetClass ?? 'POWERED',
        groupId: vehicle.groupId ?? '',
        driverId: vehicle.driverId ?? '',
        isActive: vehicle.isActive,
        icon: vehicle.icon ?? '',
        notes: vehicle.notes ?? '',
      }}
    >
      <GeneralFields />
    </EditableSection>
  );
}
