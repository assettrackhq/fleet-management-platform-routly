import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { EffectiveNote } from '@/components/profile-inheritance/EffectiveNote';
import type { ShownSource } from '@/components/profile-inheritance/useProfileLayer';
import { Label, SELECT_CONTROL } from '@/components/ui';
import type { ProfileTarget, TripProfile } from '@/lib/api';

/** The unit's sensors a trip setting may name, by the name ingest reads them with. */
export interface TripSensorOptions {
  ignition: string[];
  privateUse: string[];
}

type SensorKey = 'ignitionSensor' | 'privateSensor';

interface TripSensorSelectsProps {
  value: TripProfile;
  onChange: <K extends keyof TripProfile>(key: K, value: TripProfile[K]) => void;
  disabled: boolean;
  sourceOf: (key: keyof TripProfile & string) => ShownSource | undefined;
  scope: ProfileTarget['scope'];
  options: TripSensorOptions;
  showIgnition: boolean;
}

function SensorSelect({
  field,
  names,
  none,
  ...props
}: Omit<TripSensorSelectsProps, 'options' | 'showIgnition'> & {
  field: SensorKey;
  names: string[];
  none: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const current = props.value[field];
  // A sensor renamed or removed since it was chosen still shows, so the
  // choice is visible to correct rather than silently blank.
  const listed = current && !names.includes(current) ? [current, ...names] : names;
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {t(`tripDetection.fields.${field}`)}
      </Label>
      <select
        id={id}
        className={SELECT_CONTROL}
        disabled={props.disabled}
        value={current ?? ''}
        onChange={(event) => props.onChange(field, event.target.value || null)}
      >
        <option value="">{none}</option>
        {listed.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <EffectiveNote value={current ?? none} source={props.sourceOf(field)} scope={props.scope} />
      {field === 'privateSensor' ? (
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t('tripDetection.hints.privateSensor')}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Which of the unit's sensors are its ignition and its private-use switch
 * (#115) — from its own list or the shared mapping it still reads (#110).
 */
export function TripSensorSelects({ options, showIgnition, ...props }: TripSensorSelectsProps) {
  const { t } = useTranslation();
  if (options.ignition.length === 0 && options.privateUse.length === 0) {
    return (
      <p className="@lg:col-span-2 text-xs text-muted-foreground">{t('tripDetection.noSensors')}</p>
    );
  }
  return (
    <>
      {showIgnition ? (
        <SensorSelect
          {...props}
          field="ignitionSensor"
          names={options.ignition}
          none={t('tripDetection.channelIgnition')}
        />
      ) : null}
      <SensorSelect
        {...props}
        field="privateSensor"
        names={options.privateUse}
        none={t('tripDetection.noPrivate')}
      />
    </>
  );
}
