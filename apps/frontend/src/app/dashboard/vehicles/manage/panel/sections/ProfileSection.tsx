import { EmissionStandards, FuelTypes, OwnershipStatuses, VehicleTypes } from '@routly/shared';
import { useTranslation } from 'react-i18next';
import { VEHICLE_BRANDS, VEHICLE_COLORS } from '@/components/vehicles/types';
import type { VehicleFormData } from '@/components/vehicles/validation';
import { InputField, SelectField } from '../fields';
import { EditableSection } from '../PropertySection';
import { day, type SectionProps } from '../types';

/**
 * What the unit is: type, make, identity, limits, starting readings and the
 * document dates. An unpowered unit is shown no fuel type and no engine hours;
 * the tank lives in the Fuel section.
 */
export function ProfileSection({ vehicle, save }: SectionProps) {
  const { t } = useTranslation();
  const powered = vehicle.assetClass !== 'UNPOWERED';
  const notSet = t('unitProps.fields.notSet');

  const values: Partial<VehicleFormData> = {
    vehicleType: vehicle.vehicleType ?? '',
    brand: vehicle.brand ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year ?? null,
    color: vehicle.color ?? '',
    vin: vehicle.vin ?? '',
    payloadKg: vehicle.payloadKg ?? null,
    ownershipStatus: vehicle.ownershipStatus ?? '',
    emissionStandard: vehicle.emissionStandard ?? '',
    grossWeightKg: vehicle.grossWeightKg ?? null,
    lengthMm: vehicle.lengthMm ?? null,
    widthMm: vehicle.widthMm ?? null,
    heightMm: vehicle.heightMm ?? null,
    speedLimit: vehicle.speedLimit ?? null,
    initialMileage: vehicle.initialMileage ?? null,
    insuranceExpiry: day(vehicle.insuranceExpiry),
    inspectionExpiry: day(vehicle.inspectionExpiry),
    registrationExpiry: day(vehicle.registrationExpiry),
    ...(powered
      ? { fuelType: vehicle.fuelType ?? '', initialEngineHours: vehicle.initialEngineHours ?? null }
      : {}),
  };

  return (
    <EditableSection
      id="profile"
      title={t('unitProps.sections.profile')}
      onSave={save}
      values={values}
    >
      <SelectField
        name="vehicleType"
        label={t('unitProps.fields.vehicleType')}
        emptyLabel={notSet}
        options={VehicleTypes.map((type) => ({
          value: type,
          label: t(`unitProps.vehicleTypes.${type}`),
        }))}
      />
      {powered && (
        <SelectField
          name="fuelType"
          label={t('unitProps.fields.fuelType')}
          emptyLabel={notSet}
          options={FuelTypes.map((type) => ({
            value: type,
            label: t(`unitProps.fuelTypes.${type}`),
          }))}
        />
      )}
      <SelectField
        name="brand"
        label={t('unitProps.fields.brand')}
        emptyLabel={notSet}
        // A brand typed in before the list existed stays selectable.
        options={[...new Set([...VEHICLE_BRANDS, ...(vehicle.brand ? [vehicle.brand] : [])])].map(
          (brand) => ({ value: brand, label: brand })
        )}
      />
      <InputField name="model" label={t('unitProps.fields.model')} />
      <InputField name="year" type="number" label={t('unitProps.fields.year')} />
      <SelectField
        name="color"
        label={t('unitProps.fields.colour')}
        emptyLabel={notSet}
        options={VEHICLE_COLORS.map((color) => ({ value: color.value, label: t(color.labelKey) }))}
      />
      <InputField name="vin" label={t('unitProps.fields.vin')} mono wide />
      <SelectField
        name="ownershipStatus"
        label={t('unitProps.fields.ownershipStatus')}
        emptyLabel={notSet}
        options={OwnershipStatuses.map((value) => ({
          value,
          label: t(`unitProps.ownershipStatuses.${value}`),
        }))}
      />
      <SelectField
        name="emissionStandard"
        label={t('unitProps.fields.emissionStandard')}
        emptyLabel={notSet}
        options={EmissionStandards.map((value) => ({
          value,
          label: t(`unitProps.emissionStandards.${value}`),
        }))}
      />
      <InputField name="grossWeightKg" type="number" label={t('unitProps.fields.grossWeightKg')} />
      <div className="grid grid-cols-3 gap-3 @lg:col-span-2">
        <InputField name="lengthMm" type="number" label={t('unitProps.fields.lengthMm')} />
        <InputField name="widthMm" type="number" label={t('unitProps.fields.widthMm')} />
        <InputField name="heightMm" type="number" label={t('unitProps.fields.heightMm')} />
      </div>
      <InputField name="payloadKg" type="number" label={t('unitProps.fields.payload')} />
      <InputField name="speedLimit" type="number" label={t('unitProps.fields.speedLimit')} />
      <InputField
        name="initialMileage"
        type="number"
        label={t('unitProps.fields.initialMileage')}
      />
      {powered && (
        <InputField
          name="initialEngineHours"
          type="number"
          label={t('unitProps.fields.initialEngineHours')}
        />
      )}
      <InputField
        name="insuranceExpiry"
        type="date"
        label={t('unitProps.fields.insuranceExpiry')}
      />
      <InputField
        name="inspectionExpiry"
        type="date"
        label={t('unitProps.fields.inspectionExpiry')}
      />
      <InputField
        name="registrationExpiry"
        type="date"
        label={t('unitProps.fields.registrationExpiry')}
        wide
      />
    </EditableSection>
  );
}
