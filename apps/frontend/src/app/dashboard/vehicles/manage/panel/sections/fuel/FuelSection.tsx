import { useTranslation } from 'react-i18next';
import { InputField } from '../../fields';
import { EditableSection, ReadOnlySection } from '../../PropertySection';
import type { SectionProps } from '../../types';
import { FuelModuleForm } from './FuelModuleForm';

/**
 * Fuel in the unit's properties: the tank volume, then the fuel module (#114).
 * An unpowered unit has no tank and no fuel calculation, so it shows neither.
 */
export function FuelSection({ vehicle, save }: SectionProps) {
  const { t } = useTranslation();
  if (vehicle.assetClass === 'UNPOWERED') {
    return (
      <ReadOnlySection id="fuel" title={t('unitProps.sections.fuel')}>
        <p className="text-sm text-muted-foreground">{t('unitProps.notes.unpowered')}</p>
      </ReadOnlySection>
    );
  }
  return (
    <EditableSection
      id="fuel"
      title={t('unitProps.sections.fuel')}
      onSave={save}
      values={{ fuelTankVolume: vehicle.fuelTankVolume ?? null }}
      after={<FuelModuleForm vehicleId={vehicle.id} />}
    >
      <InputField name="fuelTankVolume" type="number" label={t('unitProps.fields.tankVolume')} />
    </EditableSection>
  );
}
