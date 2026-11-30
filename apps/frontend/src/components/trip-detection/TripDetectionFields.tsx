import { useTranslation } from 'react-i18next';
import { EffectiveNote } from '@/components/profile-inheritance/EffectiveNote';
import type { ShownSource } from '@/components/profile-inheritance/useProfileLayer';
import { Checkbox } from '@/components/ui';
import type { ProfileTarget, TripDetectionSource, TripProfile } from '@/lib/api';
import { TRIP_FIELDS, type TripFieldGroup } from './fields';
import { TripNumberControl } from './TripNumberControl';
import { type TripSensorOptions, TripSensorSelects } from './TripSensorSelects';

interface TripDetectionFieldsProps {
  value: TripProfile;
  onChange: <K extends keyof TripProfile>(key: K, value: TripProfile[K]) => void;
  disabled: boolean;
  sourceOf: (key: keyof TripProfile & string) => ShownSource | undefined;
  scope: ProfileTarget['scope'];
  /** A unit without an engine: no ignition, no ignition-based option. */
  unpowered?: boolean;
  /** The unit's switch sensors; only a unit has any to choose. */
  sensors?: TripSensorOptions;
}

const SOURCES: TripDetectionSource[] = ['ignition', 'speed', 'gps'];
const GROUPS: TripFieldGroup[] = ['trips', 'stops', 'quality'];

function GroupTitle({ children }: { children: string }) {
  return (
    <h4 className="@lg:col-span-2 mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h4>
  );
}

/**
 * Every trip detection setting (#115): how movement is detected, what makes a
 * trip, when a stop ends one, which points are believed, and — for a unit —
 * which of its sensors are its ignition and its private-use switch. The same
 * fields edit the organisation's values in settings, a group's and a unit's.
 */
export function TripDetectionFields({
  value,
  onChange,
  disabled,
  sourceOf,
  scope,
  unpowered,
  sensors,
}: TripDetectionFieldsProps) {
  const { t } = useTranslation();
  const offered = SOURCES.filter((source) => !unpowered || source !== 'ignition');
  const byIgnition = !unpowered && value.detection.includes('ignition');
  const detectionShown = value.detection
    .filter((source) => offered.includes(source))
    .map((source) => t(`tripDetection.detection.${source}`))
    .join(', ');

  return (
    <div className="grid gap-3 @lg:grid-cols-2">
      <GroupTitle>{t('tripDetection.groups.detection')}</GroupTitle>
      <fieldset className="@lg:col-span-2 min-w-0" disabled={disabled}>
        <legend className="sr-only">{t('tripDetection.groups.detection')}</legend>
        <div className="flex flex-wrap gap-x-4">
          {offered.map((source) => {
            const on = value.detection.includes(source);
            const last = on && value.detection.length === 1;
            return (
              <label key={source} className="flex min-h-11 items-center gap-2 text-sm">
                <Checkbox
                  checked={on}
                  disabled={disabled || last}
                  onChange={(event) =>
                    onChange(
                      'detection',
                      event.target.checked
                        ? SOURCES.filter((s) => s === source || value.detection.includes(s))
                        : value.detection.filter((s) => s !== source)
                    )
                  }
                />
                {t(`tripDetection.detection.${source}`)}
              </label>
            );
          })}
        </div>
        <EffectiveNote value={detectionShown} source={sourceOf('detection')} scope={scope} />
        <p className="mt-0.5 text-xs text-muted-foreground">
          {unpowered ? t('tripDetection.unpowered') : t('tripDetection.detectionHint')}
        </p>
      </fieldset>

      {GROUPS.map((group) => [
        <GroupTitle key={group}>{t(`tripDetection.groups.${group}`)}</GroupTitle>,
        ...TRIP_FIELDS[group]
          .filter((field) => byIgnition || !field.ignitionOnly)
          .map((field) => (
            <TripNumberControl
              key={field.key}
              field={field}
              value={value}
              disabled={disabled}
              source={sourceOf(field.key)}
              scope={scope}
              onChange={(key, stored) => onChange(key, stored)}
            />
          )),
      ])}

      {sensors ? (
        <>
          <GroupTitle>{t('tripDetection.groups.sensors')}</GroupTitle>
          <TripSensorSelects
            value={value}
            onChange={onChange}
            disabled={disabled}
            sourceOf={sourceOf}
            scope={scope}
            options={sensors}
            showIgnition={byIgnition}
          />
        </>
      ) : null}
    </div>
  );
}
