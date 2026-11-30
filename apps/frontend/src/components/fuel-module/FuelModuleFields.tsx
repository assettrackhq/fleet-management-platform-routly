import { useTranslation } from 'react-i18next';
import { EffectiveNote } from '@/components/profile-inheritance/EffectiveNote';
import { Checkbox } from '@/components/ui';
import type { FuelProfile } from '@/lib/api';
import { FuelFieldControl } from './FuelFieldControl';
import { FUEL_GROUPS, type FuelGroup, type FuelSource, NORM_KEYS } from './fields';

interface LevelSensorOption {
  id: string;
  name: string;
}

interface FuelModuleFieldsProps {
  value: FuelProfile;
  inherited: FuelProfile;
  onChange: <K extends keyof FuelProfile>(key: K, value: FuelProfile[K]) => void;
  disabled?: boolean;
  /** The unit's fuel level sensors; absent at fleet level, where there is no unit. */
  sensors?: LevelSensorOption[];
  /** At a unit: where each value comes from — the fleet, its group or the unit (#196). */
  source?: FuelSource;
}

const ORDER: FuelGroup[] = ['fill', 'drain', 'filtration', 'consumption'];

/** A sensor chosen by its id, or by the name it had on the shared mapping (#196). */
const chosenAs = (sensor: LevelSensorOption) => [sensor.id, `mapping:${sensor.name}`];

function GroupTitle({ children }: { children: string }) {
  return (
    <h4 className="@lg:col-span-2 mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h4>
  );
}

/**
 * Every field of the fuel module (#114), grouped: the unit's level sensors,
 * fill and drain criteria, filtration and the consumption method. The same
 * fields edit the fleet's defaults in settings and one unit's in its
 * properties; only the unit has sensors to choose.
 */
export function FuelModuleFields({
  value,
  inherited,
  onChange,
  disabled,
  sensors,
  source,
}: FuelModuleFieldsProps) {
  const { t } = useTranslation();
  const fieldProps = { value, inherited, onChange, disabled, source };
  const off = !value.enabled;
  const chosen = (sensors ?? []).filter((sensor) =>
    chosenAs(sensor).some((id) => value.levelSensors.includes(id))
  );

  return (
    <div className="grid gap-3 @lg:grid-cols-2">
      <GroupTitle>{t('fuelModule.groups.general')}</GroupTitle>
      <FuelFieldControl {...fieldProps} field={{ kind: 'boolean', key: 'enabled' }} />
      {sensors ? (
        <fieldset className="min-w-0" disabled={disabled || off}>
          <legend className="mb-1 text-xs text-muted-foreground">
            {t('fuelModule.fields.levelSensors')}
          </legend>
          {sensors.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('fuelModule.hints.noLevelSensors')}</p>
          ) : (
            sensors.map((sensor) => (
              <label key={sensor.id} className="flex min-h-11 items-center gap-2 text-sm">
                <Checkbox
                  checked={chosen.includes(sensor)}
                  onChange={(event) =>
                    onChange(
                      'levelSensors',
                      event.target.checked
                        ? [...value.levelSensors, sensor.id]
                        : value.levelSensors.filter((id) => !chosenAs(sensor).includes(id))
                    )
                  }
                />
                {sensor.name}
              </label>
            ))
          )}
          {source ? (
            <EffectiveNote
              value={chosen.map((s) => s.name).join(' + ') || t('fuelModule.firstLevelSensor')}
              source={source.of('levelSensors')}
              scope={source.scope}
            />
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground">{t('fuelModule.hints.levelSensors')}</p>
        </fieldset>
      ) : null}

      {off
        ? null
        : ORDER.map((group) => [
            <GroupTitle key={group}>{t(`fuelModule.groups.${group}`)}</GroupTitle>,
            ...FUEL_GROUPS[group]
              .filter((field) => value.consumptionMethod === 'rate' || !NORM_KEYS.has(field.key))
              .map((field) => <FuelFieldControl key={field.key} {...fieldProps} field={field} />),
          ])}
      {!off && value.consumptionMethod === 'rate' ? (
        <p className="@lg:col-span-2 text-xs text-muted-foreground">
          {t('fuelModule.hints.consumptionRate')}
        </p>
      ) : null}
    </div>
  );
}
